"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { mediaKindOf } from "@/lib/media-kind";
import { revalidateMediaPaths } from "@/server/cache/revalidate-media";
import { deleteEmptyCollections } from "@/server/collections/delete-empty-collections";
import { collectionHref } from "./collection-href";

export type CollectionOption = {
	id: number;
	name: string;
	nameFr: string | null;
	isManual: boolean;
	size: number;
};

const OPTION_SELECT = {
	id: true,
	name: true,
	nameFr: true,
	externalId: true,
	_count: { select: { media: true } },
} as const;

function toOption(c: {
	id: number;
	name: string;
	nameFr: string | null;
	externalId: string | null;
	_count: { media: number };
}): CollectionOption {
	return {
		id: c.id,
		name: c.name,
		nameFr: c.nameFr,
		isManual: c.externalId === null,
		size: c._count.media,
	};
}

function cleanName(name: string): string {
	const trimmed = name.trim();
	if (!trimmed) throw new Error("A collection needs a name.");
	return trimmed;
}

export async function getCollectionForMedia(
	mediaId: number,
): Promise<CollectionOption | null> {
	await requireAdmin();
	const media = await db.media.findUnique({
		where: { id: mediaId },
		select: { collection: { select: OPTION_SELECT } },
	});
	return media?.collection ? toOption(media.collection) : null;
}

export async function searchCollections(
	query: string,
): Promise<CollectionOption[]> {
	await requireAdmin();
	const q = query.trim();
	if (!q) return [];
	const rows = await db.collection.findMany({
		where: {
			OR: [
				{ name: { contains: q, mode: "insensitive" } },
				{ nameFr: { contains: q, mode: "insensitive" } },
			],
		},
		select: OPTION_SELECT,
		orderBy: { name: "asc" },
		take: 8,
	});
	return rows.map(toOption);
}

// Moves the titles into collectionId (null removes them), pinned so re-enrichment keeps the choice.
async function assign(mediaIds: number[], collectionId: number | null) {
	const before = await db.media.findMany({
		where: { id: { in: mediaIds } },
		select: {
			id: true,
			type: true,
			collectionId: true,
			movie: { select: { format: true } },
		},
	});
	await db.media.updateMany({
		where: { id: { in: mediaIds } },
		data: { collectionId, collectionPinned: true },
	});

	const touched = new Set<number>();
	for (const m of before)
		if (m.collectionId != null) touched.add(m.collectionId);
	await deleteEmptyCollections(touched);
	if (collectionId != null) touched.add(collectionId);

	for (const id of touched) revalidatePath(collectionHref(id));
	for (const m of before)
		revalidateMediaPaths(m.id, mediaKindOf(m.type, m.movie?.format));
}

export async function setMediaCollection(
	mediaId: number,
	collectionId: number | null,
): Promise<CollectionOption | null> {
	await requireAdmin();
	await assign([mediaId], collectionId);
	return getCollectionForMedia(mediaId);
}

export async function addToCollection(
	collectionId: number,
	mediaIds: number[],
) {
	await requireAdmin();
	if (mediaIds.length === 0) throw new Error("Pick at least one title.");
	await assign(mediaIds, collectionId);
}

export async function createCollection(
	name: string,
	nameFr: string | null,
	mediaIds: number[],
): Promise<CollectionOption> {
	await requireAdmin();
	if (mediaIds.length === 0) throw new Error("Pick at least one title.");
	const created = await db.collection.create({
		data: { name: cleanName(name), nameFr: nameFr?.trim() || null },
		select: { id: true },
	});
	await assign(mediaIds, created.id);
	const row = await db.collection.findUniqueOrThrow({
		where: { id: created.id },
		select: OPTION_SELECT,
	});
	return toOption(row);
}

// Manual collections only: TMDB ones get their name refreshed by ingest.
export async function renameCollection(
	collectionId: number,
	name: string,
	nameFr: string | null,
) {
	await requireAdmin();
	const { count } = await db.collection.updateMany({
		where: { id: collectionId, externalId: null },
		data: { name: cleanName(name), nameFr: nameFr?.trim() || null },
	});
	if (count === 0) throw new Error("Only manual collections can be renamed.");
	revalidatePath(collectionHref(collectionId));
	const members = await db.media.findMany({
		where: { collectionId },
		select: { id: true, type: true, movie: { select: { format: true } } },
	});
	for (const m of members)
		revalidateMediaPaths(m.id, mediaKindOf(m.type, m.movie?.format));
}

export async function dismissCollectionSuggestion(stem: string) {
	await requireAdmin();
	await db.collectionSuggestionDismissal.upsert({
		where: { stem },
		update: {},
		create: { stem },
	});
	revalidatePath("/admin/collection-suggestions");
}
