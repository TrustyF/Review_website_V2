"use server";
import { db } from "@/server/db/client";
import {
	MediaStatus,
	MediaType,
	type MovieFormat,
	type Prisma,
} from "@prisma/client";
import {
	type MediaKind,
	isMediaKind,
	mediaKindOf,
	mediaKindWhere,
} from "@/lib/media-kind";
import { WORLD_MAP_COUNTRIES } from "@/components/stats/world-map/world-map-paths.generated";
import { toPersonPhotoSrc } from "@/server/resolvers/asset-paths";
import { buildTimeline } from "@/components/stats/stats-timeline";
import {
	BROAD_GENRES,
	type ComparisonBin,
	MEDIA_TYPE_ORDER,
	PERSON_ROLE_NAMES,
	type PersonRole,
	type PersonStat,
	RUNTIME_BAND_MINUTES,
	RUNTIME_MAX,
	RUNTIME_MIN,
	type StatsData,
	TOP_PEOPLE_COUNT,
} from "@/components/stats/stats-types";

// Same public-facing shape as dbPublic, applied by hand — dbPublic only
// patches findMany/findFirst/findUnique/count, not groupBy/aggregate.
const MEDIA_FILTER = {
	isDeleted: false,
	isAdult: false,
	status: { notIn: [MediaStatus.ANNOUNCED, MediaStatus.UPCOMING] },
} satisfies Prisma.MediaWhereInput;

const RATING_TIER_COUNT = 10;
// Same reasoning as the world map's own MIN_SAMPLE_FOR_RATING — a person with
// one or two credits shouldn't be able to top the avg-rating leaderboard.
const MIN_SAMPLE_FOR_PERSON_RATING = 3;
// Min titles behind a me-vs-public average: a fixed floor, or a share of the
// chart's titles when there are many. Matches the scatter's average line.
const MIN_SAMPLE_FOR_COMPARISON = 8;
const MIN_SHARE_FOR_COMPARISON = 0.02;
// Bins pooled on each side when averaging a point.
const COMPARISON_WINDOW = 1;
const POPULARITY_BUCKETS = 5;
// Top-10-billed only — cuts off cameos/bit parts (Stan Lee's Marvel cameos
// all land at order 18+, median 35) that shouldn't dominate the ranking.
const TOP_BILLING_CUTOFF = 10;

const COUNTRY_NAME_BY_CODE = new Map(
	WORLD_MAP_COUNTRIES.map((c) => [c.code, c.name]),
);

// Jan 1 (inclusive) to Jan 1 next year (exclusive), UTC — undefined for "All".
function reviewYearRange(
	year: number | null,
): Prisma.DateTimeFilter | undefined {
	if (year == null) return undefined;
	return {
		gte: new Date(Date.UTC(year, 0, 1)),
		lt: new Date(Date.UTC(year + 1, 0, 1)),
	};
}

// "All" (type: null) matches today's catalog-wide filter; a specific kind
// narrows every query down to it. AND, so callers can still add their own NOT.
function mediaFilterWithType(type: MediaKind | null): Prisma.MediaWhereInput {
	return type ? { AND: [MEDIA_FILTER, mediaKindWhere(type)] } : MEDIA_FILTER;
}

// Shorts are MOVIE rows, so comparing kinds needs the movie's format too.
function kindOfMedia(media: {
	type: MediaType;
	movie?: { format: MovieFormat | null } | null;
}): MediaKind {
	return mediaKindOf(media.type, media.movie?.format);
}

// Combines both scopes — "All"/"All" matches today's catalog-wide behavior;
// a specific year narrows to media actually reviewed/watched that year.
function reviewedMediaFilter(
	year: number | null,
	type: MediaKind | null,
): Prisma.MediaWhereInput {
	const range = reviewYearRange(year);
	const base = mediaFilterWithType(type);
	return range ? { ...base, review: { createDate: range } } : base;
}

// 0 is TMDB's "no votes yet", not a real score.
function isRealPublicRating(r: number | null): r is number {
	return r != null && r > 0;
}

// Mid-rank percentile (0–100): ties share the middle of their run.
function percentileRank(sorted: number[], v: number): number {
	let lo = 0;
	let hi = sorted.length;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if (sorted[mid]! < v) lo = mid + 1;
		else hi = mid;
	}
	let end = lo;
	while (end < sorted.length && sorted[end] === v) end++;
	return ((lo + (end - lo) / 2) / sorted.length) * 100;
}

// Puts both ratings on my 0–10 scale: mine as is, the public one as the rating
// I give at the same rank (its rank among the public's scores).
function myScale(population: { my: number; pub: number }[]) {
	const mine = population.map((p) => p.my).sort((a, b) => a - b);
	const pubs = population.map((p) => p.pub).sort((a, b) => a - b);
	const n = mine.length;
	const atPercentile = (p: number) => {
		const pos = Math.min(n - 1, Math.max(0, (p / 100) * n - 0.5));
		const lo = mine[Math.floor(pos)]!;
		const hi = mine[Math.ceil(pos)]!;
		return lo + (hi - lo) * (pos - Math.floor(pos));
	};
	return (my: number, pub: number) => ({
		my,
		pub: n > 0 ? atPercentile(percentileRank(pubs, pub)) : pub,
	});
}

const average = (values: number[]) =>
	values.reduce((a, b) => a + b, 0) / values.length;

// Contiguous bins from the lowest to highest well-sampled key; thin bins in
// between become gaps. Each average pools the bin with its neighbours.
function compareBins(
	entries: { key: number; my: number; pub: number }[],
	step: number,
): ComparisonBin[] {
	const groups = new Map<number, { my: number[]; pub: number[] }>();
	for (const { key, my, pub } of entries) {
		const group = groups.get(key) ?? { my: [], pub: [] };
		group.my.push(my);
		group.pub.push(pub);
		groups.set(key, group);
	}
	const minSample = Math.max(
		MIN_SAMPLE_FOR_COMPARISON,
		Math.ceil(entries.length * MIN_SHARE_FOR_COMPARISON),
	);
	const enough = (key: number) =>
		(groups.get(key)?.my.length ?? 0) >= minSample;
	const keys = [...groups.keys()].filter(enough);
	if (keys.length === 0) return [];
	const bins: ComparisonBin[] = [];
	for (let key = Math.min(...keys); key <= Math.max(...keys); key += step) {
		if (!enough(key)) {
			bins.push({ key, myAvg: null, publicAvg: null });
			continue;
		}
		const window = { my: [] as number[], pub: [] as number[] };
		for (let k = -COMPARISON_WINDOW; k <= COMPARISON_WINDOW; k++) {
			const group = groups.get(key + k * step);
			if (!group) continue;
			window.my.push(...group.my);
			window.pub.push(...group.pub);
		}
		bins.push({
			key,
			myAvg: average(window.my),
			publicAvg: average(window.pub),
		});
	}
	return bins;
}

export async function getStats(
	year: number | null = null,
	type: MediaKind | null = null,
): Promise<StatsData> {
	if (type !== null && !isMediaKind(type))
		throw new Error("Unknown media type");
	const range = reviewYearRange(year);
	const mediaFilter = reviewedMediaFilter(year, type);
	// The vs-public charts compare one type at a time; "All" shows movies.
	const vsType = type ?? MediaType.MOVIE;
	const reviewMediaFilter = mediaFilterWithType(type);

	const [
		titles,
		reviewsWritten,
		avgRatingResult,
		movieRuntimeResult,
		typeMediaRows,
		countryMediaRows,
		countries,
		genreMediaRows,
		genres,
		reviewRatings,
		allReviewDates,
		rankPopulation,
		mediaReleaseDates,
		personCredits,
	] = await Promise.all([
		db.media.count({ where: mediaFilter }),
		db.review.count({
			where: {
				media: reviewMediaFilter,
				body: { not: null },
				...(range ? { createDate: range } : {}),
			},
		}),
		db.review.aggregate({
			where: {
				media: reviewMediaFilter,
				...(range ? { createDate: range } : {}),
			},
			_avg: { rating: true },
		}),
		db.movie.aggregate({
			where: { media: mediaFilter },
			_sum: { runtime: true },
		}),
		db.media.findMany({
			where: mediaFilter,
			select: {
				type: true,
				movie: { select: { format: true } },
				review: { select: { rating: true } },
			},
		}),
		db.media.findMany({
			where: { ...mediaFilter, countryId: { not: null } },
			select: { countryId: true, review: { select: { rating: true } } },
		}),
		db.country.findMany({ select: { id: true, countryCode2: true } }),
		db.mediaGenre.findMany({
			where: { media: mediaFilter },
			select: {
				mediaId: true,
				genreId: true,
				media: { select: { review: { select: { rating: true } } } },
			},
			orderBy: { genreId: "asc" },
		}),
		db.genre.findMany({ select: { id: true, name: true } }),
		db.review.findMany({
			where: {
				media: reviewMediaFilter,
				...(range ? { createDate: range } : {}),
			},
			select: {
				rating: true,
				createDate: true,
				media: {
					select: {
						id: true,
						type: true,
						title: true,
						titleFr: true,
						publicRating: true,
						releaseDate: true,
						movie: {
							select: { runtime: true, popularity: true, format: true },
						},
						tvShow: { select: { popularity: true } },
					},
				},
			},
		}),
		// Always unscoped by year (drives the year selector + the "Reviews per
		// year" chart, which stays full-history) but still respects the type filter.
		db.review.findMany({
			where: { media: reviewMediaFilter },
			select: {
				createDate: true,
				rating: true,
				media: {
					select: {
						id: true,
						title: true,
						titleFr: true,
						type: true,
						movie: { select: { format: true } },
						publicRating: true,
						releaseDate: true,
						mediaGenres: { select: { genreId: true } },
					},
				},
			},
		}),
		// Every rated movie, unscoped by year, so the rank mapping doesn't move with the filters.
		db.review.findMany({
			where: {
				rating: { not: null },
				media: {
					AND: [MEDIA_FILTER, mediaKindWhere(vsType)],
					publicRating: { gt: 0 },
				},
			},
			select: { rating: true, media: { select: { publicRating: true } } },
		}),
		db.media.findMany({
			where: { ...mediaFilter, releaseDate: { not: null } },
			select: { releaseDate: true },
		}),
		db.credit.findMany({
			where: {
				personId: { not: null },
				// Top People is movie-only. NOT (not `type:`) so this composes with
				// mediaFilter's own `type` key instead of overwriting it.
				media: { ...mediaFilter, NOT: { type: MediaType.TVSHOW } },
				role: { name: { in: Object.values(PERSON_ROLE_NAMES).flat() } },
				// Director's order/character are always null — each branch below
				// explicitly keeps null, since SQL's NOT(NULL ...) is NULL not true.
				AND: [
					// No dedicated voice-role flag — TMDB bakes it into the character
					// string instead (e.g. "Woody (voice)").
					{
						OR: [
							{ character: null },
							{ NOT: { character: { contains: "(voice)" } } },
						],
					},
					// Top-billed only — excludes cameos/bit parts (see TOP_BILLING_CUTOFF).
					{ OR: [{ order: null }, { order: { lt: TOP_BILLING_CUTOFF } }] },
				],
			},
			select: {
				personId: true,
				mediaId: true,
				role: { select: { name: true } },
				media: { select: { review: { select: { rating: true } } } },
			},
		}),
	]);

	const typeStats = new Map<
		MediaKind,
		{ count: number; ratingSum: number; ratingCount: number }
	>();
	for (const m of typeMediaRows) {
		const kind = kindOfMedia(m);
		const stat = typeStats.get(kind) ?? {
			count: 0,
			ratingSum: 0,
			ratingCount: 0,
		};
		stat.count++;
		if (m.review?.rating != null) {
			stat.ratingSum += m.review.rating;
			stat.ratingCount++;
		}
		typeStats.set(kind, stat);
	}
	const byType = MEDIA_TYPE_ORDER.map((t) => {
		const stat = typeStats.get(t);
		return {
			type: t,
			count: stat?.count ?? 0,
			avgRating:
				stat && stat.ratingCount > 0 ? stat.ratingSum / stat.ratingCount : null,
		};
	});

	const countryCodeById = new Map(countries.map((c) => [c.id, c.countryCode2]));
	const countryStats = new Map<
		number,
		{ count: number; ratingSum: number; ratingCount: number }
	>();
	for (const m of countryMediaRows) {
		const stat = countryStats.get(m.countryId!) ?? {
			count: 0,
			ratingSum: 0,
			ratingCount: 0,
		};
		stat.count++;
		if (m.review?.rating != null) {
			stat.ratingSum += m.review.rating;
			stat.ratingCount++;
		}
		countryStats.set(m.countryId!, stat);
	}
	const worldMap = [...countryStats.entries()]
		.map(([countryId, stat]) => {
			const code = countryCodeById.get(countryId);
			if (!code) return null;
			return {
				code,
				name: COUNTRY_NAME_BY_CODE.get(code) ?? code,
				count: stat.count,
				avgRating:
					stat.ratingCount > 0 ? stat.ratingSum / stat.ratingCount : null,
			};
		})
		.filter((c) => c !== null)
		.sort((a, b) => b.count - a.count);
	const topCountries = worldMap.slice(0, 8);

	// Caps genre "tags" per title before counting — MangaDex returns loose
	// lists of up to 12 (vs. TMDB's curated ~3) that would otherwise dominate.
	const MAX_GENRES_PER_MEDIA = 10;
	const genreRowCountByMedia = new Map<number, number>();
	const cappedGenreMediaRows = genreMediaRows.filter((g) => {
		const seen = genreRowCountByMedia.get(g.mediaId) ?? 0;
		genreRowCountByMedia.set(g.mediaId, seen + 1);
		return seen < MAX_GENRES_PER_MEDIA;
	});

	const genreNameById = new Map(genres.map((g) => [g.id, g.name]));
	const genreStatsByName = new Map<
		string,
		{ count: number; ratingSum: number; ratingCount: number }
	>();
	for (const g of cappedGenreMediaRows) {
		const name = genreNameById.get(g.genreId);
		if (!name || BROAD_GENRES.has(name)) continue;
		const stat = genreStatsByName.get(name) ?? {
			count: 0,
			ratingSum: 0,
			ratingCount: 0,
		};
		stat.count++;
		const rating = g.media.review?.rating;
		if (rating != null) {
			stat.ratingSum += rating;
			stat.ratingCount++;
		}
		genreStatsByName.set(name, stat);
	}
	// Full list, not just top 7 — the client re-ranks by count or avg rating
	// depending on its own toggle, same as the world map's top-countries list.
	const genreStats = [...genreStatsByName.entries()].map(([name, stat]) => ({
		name,
		count: stat.count,
		avgRating: stat.ratingCount > 0 ? stat.ratingSum / stat.ratingCount : null,
	}));

	// Index i holds ratings nearest to i + 1 (1–10); 7.5 rounds up to 8 only.
	const ratingTier = (r: number) =>
		Math.min(Math.max(Math.round(r), 1), RATING_TIER_COUNT) - 1;
	const ratingCounts = new Array<number>(RATING_TIER_COUNT).fill(0);
	const publicCounts = new Array<number>(RATING_TIER_COUNT).fill(0);
	let unrated = 0;
	// Same one-type rule as the vs-public charts.
	for (const { rating, media } of reviewRatings) {
		if (kindOfMedia(media) !== vsType) continue;
		const publicRating = media.publicRating;
		if (isRealPublicRating(publicRating)) {
			const tier = ratingTier(publicRating);
			publicCounts[tier] = (publicCounts[tier] ?? 0) + 1;
		}
		if (rating == null) {
			unrated++;
			continue;
		}
		const tier = ratingTier(rating);
		ratingCounts[tier] = (ratingCounts[tier] ?? 0) + 1;
	}

	// Longest run of consecutive calendar days (UTC) with at least one review,
	// within the same year/type scope as the rest of the tiles.
	const reviewDayKeys = [
		...new Set(
			reviewRatings.map((r) => Math.floor(r.createDate.getTime() / 86400000)),
		),
	].sort((a, b) => a - b);
	let longestStreakDays = reviewDayKeys.length > 0 ? 1 : 0;
	let currentStreak = longestStreakDays;
	for (let i = 1; i < reviewDayKeys.length; i++) {
		const prevDay = reviewDayKeys[i - 1] as number;
		const day = reviewDayKeys[i] as number;
		currentStreak = day - prevDay === 1 ? currentStreak + 1 : 1;
		longestStreakDays = Math.max(longestStreakDays, currentStreak);
	}

	const reviewsByYearMap = new Map<number, number>();
	for (const { createDate } of allReviewDates) {
		const y = createDate.getUTCFullYear();
		reviewsByYearMap.set(y, (reviewsByYearMap.get(y) ?? 0) + 1);
	}
	const reviewsByYear = [...reviewsByYearMap.entries()]
		.map(([y, count]) => ({ year: y, count }))
		.sort((a, b) => a.year - b.year);
	const years = reviewsByYear.map((y) => y.year);

	const mediaByDecadeMap = new Map<number, number>();
	for (const { releaseDate } of mediaReleaseDates) {
		const decade = Math.floor(releaseDate!.getUTCFullYear() / 10) * 10;
		mediaByDecadeMap.set(decade, (mediaByDecadeMap.get(decade) ?? 0) + 1);
	}
	const mediaByDecade = [...mediaByDecadeMap.entries()]
		.map(([decade, count]) => ({ decade, count }))
		.sort((a, b) => a.decade - b.decade);

	// personId -> mediaId -> rating — mediaId-keyed so a person double-credited
	// under two role names in the same category (e.g. Screenplay + Story) counts once.
	const byRole: Record<PersonRole, Map<number, Map<number, number | null>>> = {
		ACTOR: new Map(),
		DIRECTOR: new Map(),
	};
	const roleByName = new Map<string, PersonRole>(
		Object.entries(PERSON_ROLE_NAMES).flatMap(([role, names]) =>
			names.map((name) => [name, role as PersonRole]),
		),
	);
	for (const c of personCredits) {
		const role = roleByName.get(c.role.name);
		if (!role) continue;
		const personMedia =
			byRole[role].get(c.personId!) ?? new Map<number, number | null>();
		personMedia.set(c.mediaId, c.media.review?.rating ?? null);
		byRole[role].set(c.personId!, personMedia);
	}

	function summarize(mediaMap: Map<number, number | null>) {
		const ratings = [...mediaMap.values()].filter(
			(r): r is number => r != null,
		);
		return {
			count: mediaMap.size,
			avgRating:
				ratings.length > 0
					? ratings.reduce((a, b) => a + b, 0) / ratings.length
					: null,
		};
	}

	const neededPersonIds = new Set<number>();
	const roleRankingIds: Record<
		PersonRole,
		{ byTitles: number[]; byRating: number[] }
	> = {
		ACTOR: { byTitles: [], byRating: [] },
		DIRECTOR: { byTitles: [], byRating: [] },
	};
	for (const role of Object.keys(byRole) as PersonRole[]) {
		const entries = [...byRole[role].entries()].map(
			([personId, mediaMap]) => [personId, summarize(mediaMap)] as const,
		);
		const byTitles = entries
			.slice()
			.sort((a, b) => b[1].count - a[1].count)
			.slice(0, TOP_PEOPLE_COUNT)
			.map(([id]) => id);
		const byRating = entries
			.filter(
				([, s]) =>
					s.avgRating != null && s.count >= MIN_SAMPLE_FOR_PERSON_RATING,
			)
			.sort((a, b) => b[1].avgRating! - a[1].avgRating!)
			.slice(0, TOP_PEOPLE_COUNT)
			.map(([id]) => id);
		roleRankingIds[role] = { byTitles, byRating };
		for (const id of [...byTitles, ...byRating]) neededPersonIds.add(id);
	}
	const people = await db.person.findMany({
		where: { id: { in: [...neededPersonIds] } },
		select: { id: true, name: true, photoPath: true },
	});
	const personById = new Map(people.map((p) => [p.id, p]));
	const topPeople = Object.fromEntries(
		(Object.keys(byRole) as PersonRole[]).map((role) => {
			const toPersonStat = (id: number) => {
				const stat = summarize(byRole[role].get(id)!);
				const person = personById.get(id);
				return {
					id,
					name: person?.name ?? "?",
					photoSrc: toPersonPhotoSrc(id, person?.photoPath ?? null),
					...stat,
				};
			};
			return [
				role,
				{
					byTitles: roleRankingIds[role].byTitles.map(toPersonStat),
					byRating: roleRankingIds[role].byRating.map(toPersonStat),
				},
			];
		}),
	) as Record<PersonRole, { byTitles: PersonStat[]; byRating: PersonStat[] }>;

	// One type means one public source, so one scale to rank against.
	const toMyScale = myScale(
		rankPopulation.flatMap(({ rating, media }) =>
			rating != null && isRealPublicRating(media.publicRating)
				? [{ my: rating, pub: media.publicRating }]
				: [],
		),
	);
	// my/pub are on my scale from here on; rawMy/rawPub keep the raw values.
	const paired = reviewRatings.flatMap(({ rating, media }) =>
		kindOfMedia(media) === vsType &&
		rating != null &&
		isRealPublicRating(media.publicRating)
			? [
					{
						media,
						rawMy: rating,
						rawPub: media.publicRating,
						...toMyScale(rating, media.publicRating),
					},
				]
			: [],
	);

	const byRuntimeEntries = paired.flatMap(({ media, my, pub }) => {
		const runtime = media.movie?.runtime;
		if (runtime == null || runtime <= 0) return [];
		const clamped = Math.min(Math.max(runtime, RUNTIME_MIN), RUNTIME_MAX);
		const key =
			Math.floor(clamped / RUNTIME_BAND_MINUTES) * RUNTIME_BAND_MINUTES;
		return [{ key, my, pub }];
	});

	// Fifths by rank, not by value: TMDB popularity is heavily long-tailed.
	const byPopularitySorted = paired
		.flatMap(({ media, my, pub }) => {
			const popularity = media.movie?.popularity ?? media.tvShow?.popularity;
			return popularity != null ? [{ popularity, my, pub }] : [];
		})
		.sort((a, b) => a.popularity - b.popularity);
	const byPopularityEntries = byPopularitySorted.map((e, i) => ({
		key: Math.floor((i * POPULARITY_BUCKETS) / byPopularitySorted.length),
		my: e.my,
		pub: e.pub,
	}));

	const vsPublic = {
		type: vsType,
		byDecade: compareBins(
			paired.flatMap(({ media, my, pub }) =>
				media.releaseDate
					? [
							{
								key: Math.floor(media.releaseDate.getUTCFullYear() / 10) * 10,
								my,
								pub,
							},
						]
					: [],
			),
			10,
		),
		byReviewYear: compareBins(
			allReviewDates.flatMap(({ createDate, rating, media }) =>
				kindOfMedia(media) === vsType &&
				rating != null &&
				isRealPublicRating(media.publicRating)
					? [
							{
								key: createDate.getUTCFullYear(),
								...toMyScale(rating, media.publicRating),
							},
						]
					: [],
			),
			1,
		),
		byRuntime: compareBins(byRuntimeEntries, RUNTIME_BAND_MINUTES),
		byPopularity:
			byPopularitySorted.length >=
			POPULARITY_BUCKETS * MIN_SAMPLE_FOR_COMPARISON
				? compareBins(byPopularityEntries, 1)
				: [],
		points: paired.map(({ media, rawMy, rawPub }) => ({
			my: rawMy,
			public: Math.round(rawPub * 10) / 10,
			mediaId: media.id,
			title: media.title,
			titleFr: media.titleFr,
		})),
	};

	return {
		year,
		years,
		type,
		totals: {
			titles,
			longestStreakDays,
			reviewsWritten,
			avgRating: avgRatingResult._avg.rating,
			movieMinutesWatched: movieRuntimeResult._sum.runtime ?? 0,
		},
		byType,
		topGenres: genreStats,
		topCountries,
		worldMap,
		topPeople,
		ratingHistogram: { counts: ratingCounts, publicCounts, unrated },
		vsPublic,
		timeline: buildTimeline(allReviewDates, genreNameById, year),
		reviewsByYear,
		mediaByDecade,
	};
}
