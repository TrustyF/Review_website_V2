import { EnrichmentStatus, MediaType, Prisma, UserRole } from "@prisma/client";
import { db, dbPublic } from "@/server/db/client";
import {
	type MediaCardRecord,
	toMediaCardRecord,
	toMediaRecord,
} from "@/components/media/types";

// Shared by the home rows and their "See all" pages (/recently-added, /recently-read, /watchlisted...).

// Every type-specific relation toMediaRecord might need.
export const EVERY_TYPE_RELATION = {
	movie: true,
	tvShow: true,
	manga: true,
	comic: true,
	game: true,
	book: true,
} as const;

export const SCREEN_MEDIA_TYPES: MediaType[] = [
	MediaType.MOVIE,
	MediaType.TVSHOW,
];

// Latest rated titles of every type, by "watched on" date.
export const RECENTLY_ADDED_WHERE: Prisma.MediaWhereInput = {
	enrichmentStatus: EnrichmentStatus.DONE,
	isAdult: false,
	review: { rating: { not: null } },
};
export const RECENTLY_ADDED_ORDER_BY: Prisma.MediaOrderByWithRelationInput = {
	review: { createDate: "desc" },
};

// Rated movies and TV, by release date. The home row adds its own date window.
export const RECENT_RELEASES_WHERE: Prisma.MediaWhereInput = {
	type: { in: SCREEN_MEDIA_TYPES },
	enrichmentStatus: EnrichmentStatus.DONE,
	isAdult: false,
	review: { rating: { not: null } },
};
// Nulls last: Postgres sorts them first on desc, which would put undated titles on top.
export const RECENT_RELEASES_ORDER_BY: Prisma.MediaOrderByWithRelationInput = {
	releaseDate: { sort: "desc", nulls: "last" },
};

// mediaGenres is included so the result matches RawMediaRecord's shape.
const CARD_INCLUDE = {
	...EVERY_TYPE_RELATION,
	review: true,
	mediaGenres: { include: { genre: true } },
} as const;

// Every rated title, newest "watched on" first; types narrows it (e.g. games for /recently-played).
export async function loadAllRecentlyAdded(
	types?: readonly MediaType[],
): Promise<MediaCardRecord[]> {
	const raw = await dbPublic.media.findMany({
		where: {
			...RECENTLY_ADDED_WHERE,
			...(types ? { type: { in: [...types] } } : {}),
		},
		include: CARD_INCLUDE,
		orderBy: RECENTLY_ADDED_ORDER_BY,
	});
	return raw.map((m) => toMediaCardRecord(toMediaRecord(m)));
}

export async function loadAllRecentReleases(): Promise<MediaCardRecord[]> {
	const raw = await dbPublic.media.findMany({
		where: RECENT_RELEASES_WHERE,
		include: CARD_INCLUDE,
		orderBy: RECENT_RELEASES_ORDER_BY,
	});
	return raw.map((m) => toMediaCardRecord(toMediaRecord(m)));
}

// The ADMIN account's watchlist (not the visitor's), shown to everyone on the home page.
// Queried from WatchlistItem, not dbPublic, so isDeleted is filtered here.
export const ADMIN_WATCHLIST_WHERE: Prisma.WatchlistItemWhereInput = {
	user: { role: UserRole.ADMIN },
	media: { isDeleted: false },
};

// Newest-added first; addedAt is keyed by media id since card records don't carry it.
export async function loadAdminWatchlist(): Promise<{
	media: MediaCardRecord[];
	addedAt: Map<number, Date>;
}> {
	const items = await db.watchlistItem.findMany({
		where: ADMIN_WATCHLIST_WHERE,
		include: { media: { include: CARD_INCLUDE } },
		orderBy: { addedAt: "desc" },
		distinct: ["mediaId"],
	});
	return {
		media: items.map((item) => toMediaCardRecord(toMediaRecord(item.media))),
		addedAt: new Map(items.map((item) => [item.mediaId, item.addedAt])),
	};
}
