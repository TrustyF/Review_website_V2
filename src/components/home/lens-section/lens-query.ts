import { mediaKindWhere } from "@/lib/media-kind";
import { unstable_cache } from "next/cache";
import {
	EnrichmentStatus,
	MediaType,
	MovieFormat,
	Prisma,
} from "@prisma/client";
import { db, dbPublic } from "@/server/db/client";
import {
	type MediaCardRecord,
	toMediaCardRecord,
	toMediaRecord,
} from "@/components/media/types";
import { sample } from "@/components/home/home-rotation";
import { HOME_LENS_TAG } from "@/server/cache/media-cache-tag";
import { type Lens, type LensRowData, lensKey } from "./lens-types";

// One poster row's worth; OneRowMediaGrid shows at most 6.
export const LENS_ROW_COUNT = 6;
// Fewer than this and the row looks sparse, so the lens isn't offered.
const MIN_ROW = 4;
// Out of 10.
const GOOD_RATING = 7;
const GEM_RATING = 6;
// Fewer TMDB votes than this counts as barely known.
const GEM_MAX_VOTES = 1000;
// In dollars; a box-office hit isn't hidden, however few TMDB votes it has.
const GEM_MAX_REVENUE = 20_000_000;
// Genre/decade pools need enough titles that a random six still feels curated.
const MIN_GENRE_TITLES = 12;
const MIN_DECADE_TITLES = 12;
const DAY_SECONDS = 24 * 60 * 60;

const SCREEN_TYPES: MediaType[] = [MediaType.MOVIE, MediaType.TVSHOW];

const BASE: Prisma.MediaWhereInput = {
	type: { in: SCREEN_TYPES },
	enrichmentStatus: EnrichmentStatus.DONE,
	isAdult: false,
	isDeleted: false,
};
const GOOD: Prisma.MediaWhereInput = {
	...BASE,
	review: { rating: { gte: GOOD_RATING } },
};
// New releases have few votes simply because they're new, so gems must be at least this old.
const GEM_MIN_AGE_YEARS = 1;

function gemsWhere(): Prisma.MediaWhereInput {
	const releasedBefore = new Date();
	releasedBefore.setFullYear(releasedBefore.getFullYear() - GEM_MIN_AGE_YEARS);
	return {
		...BASE,
		type: MediaType.MOVIE,
		releaseDate: { lt: releasedBefore },
		review: { rating: { gte: GEM_RATING } },
		movie: {
			voteCount: { lt: GEM_MAX_VOTES },
			AND: [
				// Unknown revenue counts as small: it's mostly obscure films TMDB has no figure for.
				{ OR: [{ revenue: null }, { revenue: { lt: GEM_MAX_REVENUE } }] },
				// Films only: documentaries almost always have few votes, and a recorded show is known through the show itself.
				// Null (unclassified) counts as a film.
				{
					OR: [
						{ format: null },
						{
							format: {
								notIn: [
									MovieFormat.STAGE,
									MovieFormat.SHORT,
									MovieFormat.DOCUMENTARY,
								],
							},
						},
					],
				},
			],
		},
	};
}

function decadeRange(decade: number): Prisma.DateTimeNullableFilter {
	return {
		gte: new Date(Date.UTC(decade, 0, 1)),
		lt: new Date(Date.UTC(decade + 10, 0, 1)),
	};
}

function countBy<T, K>(items: T[], key: (item: T) => K | null): Map<K, number> {
	const counts = new Map<K, number>();
	for (const item of items) {
		const k = key(item);
		if (k != null) counts.set(k, (counts.get(k) ?? 0) + 1);
	}
	return counts;
}

// Every lens with enough titles behind it.
async function queryPool(): Promise<Lens[]> {
	const [genreRows, collectionRows, decadeRows] = await Promise.all([
		db.mediaGenre.findMany({
			where: { media: GOOD },
			select: { mediaId: true, genre: { select: { name: true } } },
		}),
		db.movie.findMany({
			where: {
				collectionId: { not: null },
				media: { ...BASE, review: { rating: { not: null } } },
			},
			select: {
				collectionId: true,
				collection: { select: { name: true, nameFr: true } },
			},
		}),
		db.media.findMany({
			where: {
				...GOOD,
				...mediaKindWhere("MOVIE"),
				releaseDate: { not: null },
			},
			select: { releaseDate: true },
		}),
	]);

	// A movie and a TV genre can share a name; count each title once per name.
	const genreTitles = new Map<string, Set<number>>();
	for (const row of genreRows) {
		const set = genreTitles.get(row.genre.name) ?? new Set<number>();
		set.add(row.mediaId);
		genreTitles.set(row.genre.name, set);
	}
	const genres: Lens[] = [...genreTitles.entries()]
		.filter(([, ids]) => ids.size >= MIN_GENRE_TITLES)
		.map(([name]) => ({ kind: "genre", name }));

	const collectionCounts = countBy(collectionRows, (r) => r.collectionId);
	const collectionNames = new Map(
		collectionRows.map((r) => [r.collectionId, r.collection]),
	);
	const collections: Lens[] = [...collectionCounts.entries()]
		.filter(([, count]) => count >= MIN_ROW)
		.flatMap(([id]) => {
			const c = collectionNames.get(id);
			return c && id != null
				? [
						{
							kind: "collection" as const,
							id,
							name: c.name,
							nameFr: c.nameFr,
						},
					]
				: [];
		});

	const decadeCounts = countBy(decadeRows, (r) =>
		r.releaseDate ? Math.floor(r.releaseDate.getUTCFullYear() / 10) * 10 : null,
	);
	const decades: Lens[] = [...decadeCounts.entries()]
		.filter(([, count]) => count >= MIN_DECADE_TITLES)
		.map(([decade]) => ({ kind: "decade", decade }));

	// Hidden gems has its own fixed row, so it's not in the rotation.
	return [...genres, ...collections, ...decades];
}

const loadPool = unstable_cache(queryPool, ["home-lens-pool"], {
	revalidate: DAY_SECONDS,
	tags: [HOME_LENS_TAG],
});

// Sampled kinds skip excluded ids; a franchise keeps every entry so its order stays whole.
async function idsFor(lens: Lens, exclude: Set<number>): Promise<number[]> {
	const fresh = (ids: number[]) => ids.filter((id) => !exclude.has(id));
	const select = { id: true } as const;
	switch (lens.kind) {
		case "genre": {
			const rows = await dbPublic.media.findMany({
				where: {
					...GOOD,
					mediaGenres: { some: { genre: { name: lens.name } } },
				},
				select,
			});
			return sample(fresh(rows.map((r) => r.id)), LENS_ROW_COUNT);
		}
		case "collection": {
			// Franchise order rather than a random handful.
			const rows = await dbPublic.media.findMany({
				where: {
					...BASE,
					movie: { collectionId: lens.id },
					review: { rating: { not: null } },
				},
				select,
				orderBy: { releaseDate: "asc" },
				take: LENS_ROW_COUNT,
			});
			return rows.map((r) => r.id);
		}
		case "decade": {
			const rows = await dbPublic.media.findMany({
				where: {
					...GOOD,
					...mediaKindWhere("MOVIE"),
					releaseDate: decadeRange(lens.decade),
				},
				select,
			});
			return sample(fresh(rows.map((r) => r.id)), LENS_ROW_COUNT);
		}
		case "gems": {
			const rows = await dbPublic.media.findMany({
				where: gemsWhere(),
				select,
			});
			return sample(fresh(rows.map((r) => r.id)), LENS_ROW_COUNT);
		}
	}
}

async function loadRow(
	lens: Lens,
	exclude: Set<number>,
): Promise<LensRowData | null> {
	const ids = await idsFor(lens, exclude);
	if (ids.length < MIN_ROW) return null;
	const raw = await dbPublic.media.findMany({
		where: { id: { in: ids } },
		include: { movie: true, tvShow: true, review: true },
	});
	const records = raw.map(toMediaRecord);
	// Collections keep franchise order; everything else leads with its best.
	const ordered =
		lens.kind === "collection"
			? ids.flatMap((id) => records.filter((m) => m.id === id))
			: records.sort(
					(a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0),
				);
	return {
		lens,
		items: ordered.map(toMediaCardRecord),
	};
}

// Picks a kind first, then a lens within it, so 35 genres don't drown out the one-off lenses.
function pickLens(
	pool: Lens[],
	excludeKeys: Set<string>,
	excludedKind: string | undefined,
): Lens | undefined {
	const others = pool.filter((l) => !excludeKeys.has(lensKey(l)));
	const freshKinds = [...new Set(others.map((l) => l.kind))].filter(
		(kind) => kind !== excludedKind,
	);
	const kinds =
		freshKinds.length > 0
			? freshKinds
			: [...new Set(others.map((l) => l.kind))];
	const [kind] = sample(kinds, 1);
	const [lens] = sample(
		others.filter((l) => l.kind === kind),
		1,
	);
	return lens;
}

const MAX_TRIES = 3;

// A random themed row; excludeKey (the one on screen) is skipped so "Spin again" always changes theme.
export async function loadRandomLensRow(
	excludeKey: string | null,
	// Titles already on the page; skipped where the lens samples.
	excludeIds: number[] = [],
): Promise<LensRowData | null> {
	const pool = await loadPool();
	const excludeIdSet = new Set(excludeIds);
	const excluded = new Set(excludeKey ? [excludeKey] : []);
	const excludedKind = excludeKey?.split(":")[0];
	for (let i = 0; i < MAX_TRIES; i++) {
		const lens = pickLens(pool, excluded, excludedKind);
		if (!lens) return null;
		const row = await loadRow(lens, excludeIdSet);
		if (row) return row;
		excluded.add(lensKey(lens));
	}
	return null;
}

// The fixed "Hidden gems" row; null when too few gems are left after excludeIds.
export async function loadHiddenGemsRow(
	excludeIds: number[] = [],
): Promise<LensRowData | null> {
	return loadRow({ kind: "gems" }, new Set(excludeIds));
}

// Every gem for /hidden-gems, best first.
export async function loadAllHiddenGems(): Promise<MediaCardRecord[]> {
	const raw = await dbPublic.media.findMany({
		where: gemsWhere(),
		include: {
			movie: true,
			review: true,
			mediaGenres: { include: { genre: true } },
		},
		orderBy: [{ review: { rating: "desc" } }, { releaseDate: "desc" }],
	});
	return raw.map((m) => toMediaCardRecord(toMediaRecord(m)));
}
