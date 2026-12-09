"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db/client";
import { ListSortMode, ListTier } from "@prisma/client";
import {
	isListThumbnailUrl,
	saveListThumbnail,
	saveListThumbnailFromUrl,
} from "@/server/resolvers/list-thumbnail-resolver";
import { readCroppedFile } from "@/server/resolvers/image-crop-resolver";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createNotification } from "@/server/notifications/create-notification";

type ListInput = {
	title: string;
	titleFr: string | null;
	description: string | null;
	descriptionFr: string | null;
	thumbnailUrl: string | null;
	sortMode: ListSortMode;
	// null = normal public list; a user id makes this a recommendation list for that account.
	targetUserId: string | null;
};

// Normalizes any thumbnail input (existing URL, /cropped/ temp file, or external link) into a self-hosted list-thumbnails URL, so nothing hotlinks another host or breaks when temp files get cleaned up.
async function resolveThumbnailUrl(
	raw: string | null | undefined,
): Promise<string | null> {
	const trimmed = raw?.trim();
	if (!trimmed) return null;
	if (isListThumbnailUrl(trimmed)) return trimmed;

	const cropped = await readCroppedFile(trimmed);
	return cropped
		? saveListThumbnail(cropped)
		: saveListThumbnailFromUrl(trimmed);
}

export async function createList(input: ListInput): Promise<number> {
	await requireAdmin();
	if (!input.title.trim()) throw new Error("Title is required");

	const list = await db.list.create({
		data: {
			title: input.title.trim(),
			titleFr: input.titleFr?.trim() || null,
			description: input.description?.trim() || null,
			descriptionFr: input.descriptionFr?.trim() || null,
			thumbnail: await resolveThumbnailUrl(input.thumbnailUrl),
			sortMode: input.sortMode,
			targetUserId: input.targetUserId,
		},
	});

	// No LIST_CREATED here: a recommendation list stays hidden from its recipient
	// until its first item, which announces it (see announceListAddition).

	revalidatePath("/lists");
	revalidatePath("/activity");
	// Belt-and-suspenders; /account already renders dynamically.
	revalidatePath("/account");
	return list.id;
}

export async function updateList(id: number, input: ListInput): Promise<void> {
	await requireAdmin();
	if (!input.title.trim()) throw new Error("Title is required");

	await db.list.update({
		where: { id },
		data: {
			title: input.title.trim(),
			titleFr: input.titleFr?.trim() || null,
			description: input.description?.trim() || null,
			descriptionFr: input.descriptionFr?.trim() || null,
			thumbnail: await resolveThumbnailUrl(input.thumbnailUrl),
			sortMode: input.sortMode,
			targetUserId: input.targetUserId,
		},
	});

	revalidatePath("/lists");
	revalidatePath(`/lists/${id}`);
	revalidatePath("/account");
}

export type RecommendationTargetOption = {
	id: string;
	username: string | null;
	name: string | null;
	email: string | null;
	// Preset avatar path or OAuth picture URL; UserPicker falls back to a placeholder when null.
	image: string | null;
};

// Populates ListForm's "recommend to" picker: every non-admin user (small trusted-circle site, no pagination needed).
export async function listRecommendationTargets(): Promise<
	RecommendationTargetOption[]
> {
	await requireAdmin();
	return findRecommendationTargets();
}

function findRecommendationTargets(): Promise<RecommendationTargetOption[]> {
	return db.user.findMany({
		where: { role: { not: "ADMIN" } },
		orderBy: { createDate: "asc" },
		select: { id: true, username: true, name: true, email: true, image: true },
	});
}

// Powers /admin/users/[id]'s header — same shape as the picker options, looked up by id instead of listed in bulk.
export async function getRecommendationTarget(
	userId: string,
): Promise<RecommendationTargetOption | null> {
	await requireAdmin();

	return db.user.findUnique({
		where: { id: userId },
		select: { id: true, username: true, name: true, email: true, image: true },
	});
}

type UserListSummary = {
	id: number;
	title: string;
	description: string | null;
	thumbnail: string | null;
	itemCount: number;
};

// Powers the admin "User lists" browser: same query as AccountPage's own recommendations, parametrized to an admin-selected user.
async function getListsForUser(
	targetUserId: string,
): Promise<UserListSummary[]> {
	await requireAdmin();

	const lists = await db.list.findMany({
		where: { targetUserId },
		include: { _count: { select: { items: true } } },
		orderBy: { createDate: "desc" },
	});

	return lists.map((list) => ({
		id: list.id,
		title: list.title,
		description: list.description,
		thumbnail: list.thumbnail,
		itemCount: list._count.items,
	}));
}

// Alternative to pasting a URL: saves a locally-picked file and returns a URL for the same thumbnailUrl field.
export async function uploadListThumbnail(formData: FormData): Promise<string> {
	await requireAdmin();
	const file = formData.get("file");
	if (!(file instanceof File)) throw new Error("No file provided");

	const bytes = Buffer.from(await file.arrayBuffer());
	return saveListThumbnail(bytes);
}

export async function deleteList(id: number): Promise<void> {
	await requireAdmin();
	await db.list.delete({ where: { id } });
	revalidatePath("/lists");
}

export type ListPickerOption = {
	id: number;
	title: string;
	// null = public list, otherwise the recommendation list's recipient.
	targetUserId: string | null;
	isMember: boolean;
};

export type ListPickerData = {
	lists: ListPickerOption[];
	users: RecommendationTargetOption[];
};

// Powers AddToListButton's picker: every list (newest first) with this media's membership flagged.
export async function getListPickerData(
	mediaId: number,
): Promise<ListPickerData> {
	await requireAdmin();

	const [lists, memberships, users] = await Promise.all([
		db.list.findMany({
			select: { id: true, title: true, targetUserId: true },
			orderBy: { createDate: "desc" },
		}),
		db.listItem.findMany({ where: { mediaId }, select: { listId: true } }),
		findRecommendationTargets(),
	]);
	const memberIds = new Set(memberships.map((m) => m.listId));

	return {
		lists: lists.map((l) => ({ ...l, isMember: memberIds.has(l.id) })),
		users,
	};
}

// Not exported: "use server" would make it a callable action. The first addition
// to a recipient's list also announces the list and completes its pending request.
async function announceListAddition(
	listId: number,
	userId: string,
	mediaId: number,
): Promise<void> {
	// Keyed on the recipient, so a list retargeted to someone new gets announced to them too.
	const announced = await db.notification.findFirst({
		where: { listId, userId, type: "LIST_CREATED" },
		select: { id: true },
	});
	if (!announced) {
		await createNotification({ type: "LIST_CREATED", userId, listId });
		const { count } = await db.recommendationRequest.updateMany({
			where: { fulfilledListId: listId, userId, status: "PENDING" },
			data: { status: "FULFILLED", resolvedAt: new Date() },
		});
		if (count > 0) {
			revalidatePath("/admin/recommendation-requests");
			revalidatePath("/account/recommendation-request");
		}
	}
	await createNotification({
		type: "LIST_ITEM_ADDED",
		userId,
		listId,
		mediaId,
	});
}

export async function addMediaToList(
	listId: number,
	mediaId: number,
): Promise<void> {
	await requireAdmin();
	// New items append to the bottom, in the unplaced pool (tier defaults to null).
	const { _max } = await db.listItem.aggregate({
		where: { listId },
		_max: { rank: true },
	});

	const { count } = await db.listItem.createMany({
		data: [{ listId, mediaId, rank: (_max.rank ?? -1) + 1 }],
		skipDuplicates: true,
	});

	// Only a recommendation list has anyone to notify; a public list's items already show up in /activity.
	const list = await db.list.findUnique({
		where: { id: listId },
		select: { targetUserId: true },
	});
	if (count > 0 && list?.targetUserId) {
		await announceListAddition(listId, list.targetUserId, mediaId);
	}

	revalidatePath(`/lists/${listId}`);
	revalidatePath("/lists");
	revalidatePath(`/media/${mediaId}`);
	revalidatePath("/activity");
}

export async function removeMediaFromList(
	listId: number,
	mediaId: number,
): Promise<void> {
	await requireAdmin();
	await db.listItem.delete({
		where: { listId_mediaId: { listId, mediaId } },
	});

	revalidatePath(`/lists/${listId}`);
	revalidatePath("/lists");
	revalidatePath(`/media/${mediaId}`);
	revalidatePath("/activity");
}

export type ListTierGroup = { tier: ListTier | null; mediaIds: number[] };

// Persists a tier-list drag: rewrites each item's tier, and its rank to its index across all groups in order. Simple 0..n-1 renumbering rather than fractional positions — cheap at this app's scale. Rows missing from groups keep their prior tier/rank.
export async function setListTiers(
	listId: number,
	groups: ListTierGroup[],
): Promise<void> {
	await requireAdmin();
	const validTiers = new Set<string>(Object.values(ListTier));
	if (groups.some((g) => g.tier !== null && !validTiers.has(g.tier))) {
		throw new Error("Invalid tier");
	}
	const rows = groups.flatMap((g) =>
		g.mediaIds.map((mediaId) => ({ mediaId, tier: g.tier })),
	);
	await db.$transaction(
		rows.map(({ mediaId, tier }, index) =>
			db.listItem.update({
				where: { listId_mediaId: { listId, mediaId } },
				data: { tier, rank: index },
			}),
		),
	);

	revalidatePath(`/lists/${listId}`);
}
