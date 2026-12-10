"use server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { sendRecommendationRequestAlert } from "@/server/email/send-recommendation-request-alert";
import type { RecommendationRequestStatus } from "@prisma/client";
// The form enforces the same limit, so this only trips on crafted requests.
import { MAX_REQUEST_MESSAGE_LENGTH } from "./recommendation-request-limits";

async function requireUserId(): Promise<string> {
	const session = await auth();
	if (!session?.user?.id) throw new Error("Not signed in");
	return session.user.id;
}

export type MyRecommendationRequest = {
	id: number;
	message: string;
	status: RecommendationRequestStatus;
	createdAt: Date;
	fulfilledListId: number | null;
	// The admin's optional note when dismissing.
	responseNote: string | null;
};

const MY_REQUEST_SELECT = {
	id: true,
	message: true,
	status: true,
	createdAt: true,
	fulfilledListId: true,
	responseNote: true,
} as const;

const MAX_NOTE_LENGTH = 1000;

function cleanMessage(message: string): string {
	const trimmed = String(message ?? "").trim();
	if (!trimmed) throw new Error("Message is required");
	if (trimmed.length > MAX_REQUEST_MESSAGE_LENGTH)
		throw new Error("Message is too long");
	return trimmed;
}

// Returned, not thrown: production builds mask thrown server action messages.
// Carries the existing request so the page can show it in place of the form.
export type CreateRecommendationRequestResult =
	| { error: "alreadyPending"; pending: MyRecommendationRequest }
	| { created: MyRecommendationRequest };

// One PENDING request per user at a time; app-level check, not a DB
// constraint — a race is harmless at this app's scale.
export async function createRecommendationRequest(
	message: string,
): Promise<CreateRecommendationRequestResult> {
	const userId = await requireUserId();
	const trimmed = cleanMessage(message);

	const existingPending = await db.recommendationRequest.findFirst({
		where: { userId, status: "PENDING" },
		select: MY_REQUEST_SELECT,
	});
	if (existingPending)
		return { error: "alreadyPending", pending: existingPending };

	const request = await db.recommendationRequest.create({
		data: { userId, message: trimmed },
		select: MY_REQUEST_SELECT,
	});

	// Best-effort — a failed alert email shouldn't fail the user's submission.
	try {
		await sendRecommendationRequestAlert(request.id);
	} catch (err) {
		console.error("Failed to send recommendation request alert email", err);
	}

	revalidatePath("/account/recommendation-request");
	return { created: request };
}

export async function getMyRecommendationRequests(): Promise<
	MyRecommendationRequest[]
> {
	const userId = await requireUserId();
	return db.recommendationRequest.findMany({
		where: { userId },
		orderBy: { createdAt: "desc" },
		select: MY_REQUEST_SELECT,
	});
}

// Returned when the admin resolved the request while the user was editing it.
export type MyRequestChangeResult = { error: "notPending" } | undefined;

export async function updateMyRecommendationRequest(
	id: number,
	message: string,
): Promise<MyRequestChangeResult> {
	const userId = await requireUserId();
	const { count } = await db.recommendationRequest.updateMany({
		where: { id, userId, status: "PENDING" },
		data: { message: cleanMessage(message) },
	});
	if (count === 0) return { error: "notPending" };
	revalidatePath("/admin/recommendation-requests");
	return undefined;
}

export async function cancelMyRecommendationRequest(
	id: number,
): Promise<MyRequestChangeResult> {
	const userId = await requireUserId();
	const { count } = await db.recommendationRequest.updateMany({
		where: { id, userId, status: "PENDING" },
		data: { status: "CANCELLED", resolvedAt: new Date() },
	});
	if (count === 0) return { error: "notPending" };
	revalidatePath("/admin/recommendation-requests");
	revalidatePath("/account/recommendation-request");
	return undefined;
}

export type AdminRecommendationRequest = {
	id: number;
	message: string;
	status: RecommendationRequestStatus;
	createdAt: Date;
	// Set as soon as a list is started for the request, even while still PENDING.
	fulfilledListId: number | null;
	responseNote: string | null;
	user: {
		id: string;
		username: string | null;
		name: string | null;
		email: string | null;
		// Lists already made for this user, offered as "use an existing list".
		recommendationLists: { id: number; title: string }[];
	};
};

export async function getRecommendationRequestsForAdmin(
	status?: RecommendationRequestStatus,
): Promise<AdminRecommendationRequest[]> {
	await requireAdmin();
	return db.recommendationRequest.findMany({
		...(status ? { where: { status } } : {}),
		orderBy: { createdAt: "desc" },
		select: {
			id: true,
			message: true,
			status: true,
			createdAt: true,
			fulfilledListId: true,
			responseNote: true,
			user: {
				select: {
					id: true,
					username: true,
					name: true,
					email: true,
					recommendationLists: {
						select: { id: true, title: true },
						orderBy: { createDate: "desc" },
					},
				},
			},
		},
	});
}

export async function getPendingRecommendationRequestCount(): Promise<number> {
	await requireAdmin();
	return db.recommendationRequest.count({ where: { status: "PENDING" } });
}

export async function dismissRecommendationRequest(
	id: number,
	note: string | null,
): Promise<void> {
	await requireAdmin();
	await db.recommendationRequest.update({
		where: { id },
		data: {
			status: "DISMISSED",
			resolvedAt: new Date(),
			responseNote: note?.trim().slice(0, MAX_NOTE_LENGTH) || null,
		},
	});
	revalidatePath("/admin/recommendation-requests");
	revalidatePath("/account/recommendation-request");
}

// Undo for a dismissal. Returned, not thrown: production builds mask thrown messages.
export async function reopenRecommendationRequest(
	id: number,
): Promise<{ error: "otherPending" } | undefined> {
	await requireAdmin();
	const request = await db.recommendationRequest.findUniqueOrThrow({
		where: { id },
		select: { userId: true },
	});
	// Keeps the one-pending-request-per-user rule.
	const otherPending = await db.recommendationRequest.findFirst({
		where: { userId: request.userId, status: "PENDING", id: { not: id } },
		select: { id: true },
	});
	if (otherPending) return { error: "otherPending" };

	await db.recommendationRequest.update({
		where: { id },
		data: { status: "PENDING", resolvedAt: null, responseNote: null },
	});
	revalidatePath("/admin/recommendation-requests");
	revalidatePath("/account/recommendation-request");
	return undefined;
}

// Links a request to a list made for its requester: a new one from "Create list for this
// user", or an existing one. Returns whether the request is now FULFILLED.
export async function linkRecommendationRequestToList(
	id: number,
	listId: number,
): Promise<{ fulfilled: boolean }> {
	await requireAdmin();
	const request = await db.recommendationRequest.findFirst({
		where: {
			id,
			status: "PENDING",
			// Only a list made for the requester themselves.
			user: { recommendationLists: { some: { id: listId } } },
		},
		select: { userId: true },
	});
	if (!request)
		throw new Error("Request not found or not for this list's user");

	// A list the user can already see fulfils it now; an unannounced one waits for its first item (see addMediaToList).
	const announced = await db.notification.findFirst({
		where: { listId, userId: request.userId, type: "LIST_CREATED" },
		select: { id: true },
	});
	await db.recommendationRequest.update({
		where: { id },
		data: announced
			? { fulfilledListId: listId, status: "FULFILLED", resolvedAt: new Date() }
			: { fulfilledListId: listId },
	});
	revalidatePath("/admin/recommendation-requests");
	revalidatePath("/account/recommendation-request");
	return { fulfilled: Boolean(announced) };
}
