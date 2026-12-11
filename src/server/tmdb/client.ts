import {
	TmdbImagesResponse,
	TmdbImagesResponseSchema,
	TmdbMovieResponse,
	TmdbMovieResponseSchema,
	TmdbMovieSearchResponseSchema,
	TmdbMovieSearchResult,
	TmdbMovieTraits,
	TmdbMovieTraitsSchema,
	TmdbPerson,
	TmdbPersonResponseSchema,
	TmdbTranslationsResponseSchema,
	TmdbTvResponse,
	TmdbTvResponseSchema,
	TmdbTvSearchResponseSchema,
	TmdbTvSearchResult,
} from "./schema";
import { MediaType } from "@prisma/client";
import { parseOrThrow } from "@/lib/arktype/parse-or-throw";
import { createRateLimiter } from "@/server/lib/rate-limited-fetch";
import { cachedJson } from "@/server/lib/response-cache";

const TMDB_BASE = "https://api.themoviedb.org/3";

// No hard documented per-second limit; light defensive spacing so a batch run can't burst unbounded.
const limiter = createRateLimiter({ minIntervalMs: 100 });

function tmdbFetch(url: string, signal?: AbortSignal): Promise<Response> {
	return limiter.fetch(url, {
		headers: new Headers({
			Accept: "application/json",
			Authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}`,
		}),
		...(signal ? { signal } : {}),
	});
}

function ConvertTypeToString(type: MediaType): string {
	const TMDB_TYPE_MAP: Partial<Record<MediaType, string>> = {
		TVSHOW: "tv",
		MOVIE: "movie",
		SHORT: "movie",
	};
	const segment = TMDB_TYPE_MAP[type];
	if (!segment) throw new Error(`No TMDB endpoint for media type ${type}`);
	return segment;
}

// A wrong/missing TMDB_ACCESS_TOKEN gets a 401 here, doubling as an env-var check.
export async function isTmdbReachable(): Promise<boolean> {
	try {
		const res = await tmdbFetch(
			`${TMDB_BASE}/authentication`,
			AbortSignal.timeout(5000),
		);
		return res.ok;
	} catch {
		return false;
	}
}

export async function fetchTmdbById(
	id: string,
	media_type: MediaType,
): Promise<TmdbMovieResponse> {
	const json = await cachedJson(
		"tmdb",
		// -kw-vid: fixtures cached before keywords/videos were appended lack them.
		`${ConvertTypeToString(media_type)}-${id}-kw-vid`,
		async () => {
			const res = await tmdbFetch(
				`${TMDB_BASE}/${ConvertTypeToString(media_type)}/${id}?&language=en-US&append_to_response=content_ratings,credits,external_ids,keywords,videos&include_video_language=en,fr`,
			);

			if (!res.ok) {
				const errorText = await res.text();
				throw new Error(
					`TMDB fetch failed for ${media_type} ${id} : ${errorText}`,
				);
			}

			return res.json();
		},
	);
	return parseOrThrow(TmdbMovieResponseSchema, json);
}
export async function fetchTmdbByName(
	name: string,
	media_type: MediaType,
	page: number,
	// language localizes the returned titles and posters; every language is searched either way.
	{
		includeAdult = true,
		language = "en-US",
	}: { includeAdult?: boolean; language?: string } = {},
): Promise<TmdbMovieSearchResult[]> {
	const res = await tmdbFetch(
		`${TMDB_BASE}/search/${ConvertTypeToString(media_type)}?query=${encodeURIComponent(name)}&include_adult=${includeAdult}&language=${language}&page=${page}`,
	);

	if (!res.ok)
		throw new Error(`TMDB fetch failed for movie ${name}: ${res.statusText}`);

	const json = await res.json();
	return parseOrThrow(TmdbMovieSearchResponseSchema, json).results;
}

// One light request for a movie that isn't necessarily in the catalog; null when TMDB doesn't have it.
export async function fetchTmdbMovieTraits(
	id: number,
): Promise<TmdbMovieTraits | null> {
	const res = await tmdbFetch(
		`${TMDB_BASE}/movie/${id}?language=en-US&append_to_response=credits,keywords,translations`,
	);
	if (res.status === 404) return null;
	if (!res.ok)
		throw new Error(`TMDB traits fetch failed for movie ${id}: ${res.status}`);
	return parseOrThrow(TmdbMovieTraitsSchema, await res.json());
}

export async function fetchTvShowById(id: string): Promise<TmdbTvResponse> {
	// -kw-vid: same fixture split as fetchTmdbById.
	const json = await cachedJson("tmdb", `tv-${id}-kw-vid`, async () => {
		// aggregate_credits, not credits — see TmdbTvResponseSchema for why.
		const res = await tmdbFetch(
			`${TMDB_BASE}/tv/${id}?&language=en-US&append_to_response=content_ratings,aggregate_credits,external_ids,keywords,videos&include_video_language=en,fr`,
		);

		if (!res.ok) {
			const errorText = await res.text();
			throw new Error(`TMDB fetch failed for tv show ${id} : ${errorText}`);
		}

		return res.json();
	});
	return parseOrThrow(TmdbTvResponseSchema, json);
}

// include_image_language=en,null keeps English/textless posters; otherwise the most-uploaded language wins.
export async function fetchTmdbImages(
	id: string,
	media_type: MediaType,
): Promise<TmdbImagesResponse> {
	const json = await cachedJson(
		"tmdb",
		`${ConvertTypeToString(media_type)}-${id}-images`,
		async () => {
			const res = await tmdbFetch(
				`${TMDB_BASE}/${ConvertTypeToString(media_type)}/${id}/images?include_image_language=en,null`,
			);

			if (!res.ok) {
				const errorText = await res.text();
				throw new Error(
					`TMDB images fetch failed for ${media_type} ${id} : ${errorText}`,
				);
			}

			return res.json();
		},
	);
	return parseOrThrow(TmdbImagesResponseSchema, json);
}

// Prefers France's own entry over other French-speaking regions (CA, BE, ...) when both exist.
export function pickFrenchTranslation({
	translations,
}: typeof TmdbTranslationsResponseSchema.infer) {
	const french = translations.filter((t) => t.iso_639_1 === "fr");
	return french.find((t) => t.iso_3166_1 === "FR") ?? french[0] ?? null;
}

async function fetchFrenchTranslationEntry(segment: string, id: string) {
	const json = await cachedJson(
		"tmdb",
		`${segment}-${id}-translations`,
		async () => {
			const res = await tmdbFetch(`${TMDB_BASE}/${segment}/${id}/translations`);
			if (!res.ok) {
				const errorText = await res.text();
				throw new Error(
					`TMDB translations fetch failed for ${segment} ${id} : ${errorText}`,
				);
			}
			return res.json();
		},
	);
	return pickFrenchTranslation(
		parseOrThrow(TmdbTranslationsResponseSchema, json),
	);
}

// One lightweight request (every language at once), not a second full detail
// fetch with language=fr-FR. TMDB's empty-string "no content" is treated as absent.
export async function fetchTmdbFrenchTranslation(
	id: string,
	media_type: MediaType,
): Promise<{
	title: string | null;
	overview: string | null;
	tagline: string | null;
}> {
	const best = await fetchFrenchTranslationEntry(
		ConvertTypeToString(media_type),
		id,
	);
	return {
		title: best?.data.title || best?.data.name || null,
		overview: best?.data.overview || null,
		tagline: best?.data.tagline || null,
	};
}

export async function fetchTmdbCollectionFrenchName(
	id: string,
): Promise<string | null> {
	const best = await fetchFrenchTranslationEntry("collection", id);
	return best?.data.title || best?.data.name || null;
}

type TmdbBackdrop = TmdbImagesResponse["backdrops"][number];

// iso_639_1: null is the closest proxy for "no title/logo art baked in", so textless is preferred
// when available; highest vote_average wins within whichever pool applies.
export function pickBestBackdrop(backdrops: TmdbBackdrop[]): string | null {
	if (backdrops.length === 0) return null;
	const textless = backdrops.filter((b) => b.iso_639_1 === null);
	const pool = textless.length > 0 ? textless : backdrops;
	return pool.reduce((best, b) =>
		b.vote_average > best.vote_average ? b : best,
	).file_path;
}

export async function fetchTvShowByName(
	name: string,
	page: number,
): Promise<TmdbTvSearchResult[]> {
	const res = await tmdbFetch(
		`${TMDB_BASE}/search/tv?query=${encodeURIComponent(name)}&include_adult=true&page=${page}`,
	);

	if (!res.ok)
		throw new Error(`TMDB fetch failed for tv show ${name}: ${res.statusText}`);

	const json = await res.json();
	return parseOrThrow(TmdbTvSearchResponseSchema, json).results;
}

// Used by backfill-person-photos.ts to get a profile photo without re-fetching a whole movie/show.
export async function fetchTmdbPersonById(id: string): Promise<TmdbPerson> {
	const res = await tmdbFetch(`${TMDB_BASE}/person/${id}`);

	if (!res.ok) {
		const errorText = await res.text();
		throw new Error(`TMDB fetch failed for person ${id} : ${errorText}`);
	}

	const json = await res.json();
	return parseOrThrow(TmdbPersonResponseSchema, json);
}
