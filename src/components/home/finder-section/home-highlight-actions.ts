"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { toPosterSrc } from "@/server/resolvers/asset-paths";

// Settings is a singleton row, always id 1 — see prisma/schema/settings.prisma.
const SETTINGS_ID = 1;

export type HomeHighlightOption = {
	id: number;
	title: string;
	itemCount: number;
	// The list's first poster, as a thumbnail in the modal.
	posterSrc: string | null;
};

// Every public list, plus which one (if any) currently fills the slot.
export async function getHomeHighlightOptions(): Promise<{
	current: number | null;
	lists: HomeHighlightOption[];
}> {
	await requireAdmin();
	const [settings, lists] = await Promise.all([
		db.settings.findUnique({
			where: { id: SETTINGS_ID },
			select: { homeHighlightListId: true },
		}),
		db.list.findMany({
			where: { targetUserId: null },
			orderBy: { createDate: "desc" },
			select: {
				id: true,
				title: true,
				_count: { select: { items: true } },
				items: {
					where: { media: { isDeleted: false, isAdult: false } },
					orderBy: { rank: "asc" },
					take: 1,
					select: { media: { select: { id: true, posterPath: true } } },
				},
			},
		}),
	]);
	return {
		current: settings?.homeHighlightListId ?? null,
		lists: lists.map((list) => {
			const first = list.items[0]?.media;
			return {
				id: list.id,
				title: list.title,
				itemCount: list._count.items,
				posterSrc: first ? toPosterSrc(first.id, first.posterPath) : null,
			};
		}),
	};
}

// Swaps the home page's "Let's get you started" slot for a public list; null puts the stacks back.
export async function setHomeHighlightList(
	listId: number | null,
): Promise<void> {
	await requireAdmin();
	if (listId !== null) {
		const list = await db.list.findFirst({
			where: { id: listId, targetUserId: null },
			select: { id: true },
		});
		if (!list) throw new Error("List not found");
	}
	const data = { homeHighlightListId: listId };
	await db.settings.upsert({
		where: { id: SETTINGS_ID },
		create: { id: SETTINGS_ID, ...data },
		update: data,
	});
	revalidatePath("/");
}
