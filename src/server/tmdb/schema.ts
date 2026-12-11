import { type } from "arktype";

const zeroToNull = type("number").pipe((n) => (n === 0 ? null : n));

const TmdbKeyword = type({ id: "number", name: "string" });
export type TmdbKeywordInput = typeof TmdbKeyword.infer;

const TmdbVideo = type({
	key: "string",
	name: "string",
	site: "string",
	type: "string",
	official: "boolean",
	published_at: "string",
	iso_639_1: "string | null",
});
export type TmdbVideoInput = typeof TmdbVideo.infer;

export const TmdbMovieResponseSchema = type({
	id: "number",
	title: "string",
	adult: "boolean",
	overview: "string | null",
	status: "string",
	release_date: "string | null",
	poster_path: "string",
	backdrop_path: "string | null",
	runtime: zeroToNull,
	budget: zeroToNull,
	revenue: zeroToNull,
	tagline: "string | null",
	imdb_id: "string | null",
	original_language: "string | null",
	vote_average: "number | null",
	"vote_count?": "number | null",
	popularity: "number | null",
	origin_country: "string[]",
	belongs_to_collection: type({ id: "number", name: "string" }).or("null"),
	// Appended via append_to_response; movies nest them under `keywords`, TV under `results`.
	"keywords?": { keywords: TmdbKeyword.array() },
	"videos?": { results: TmdbVideo.array() },
	genres: type({
		id: "number",
		name: "string",
	}).array(),
	production_companies: type({
		id: "number",
		name: "string",
		logo_path: "string | null",
		origin_country: "string",
	}).array(),
	production_countries: type({
		iso_3166_1: "string",
		name: "string",
	}).array(),
	credits: {
		cast: type({
			id: "number",
			name: "string",
			character: "string",
			order: "number",
			profile_path: "string | null",
		}).array(),
		// profile_path requested here too so crew gets a stored photoPath like cast; which get
		// downloaded is a separate read-time decision (person-photo-eligibility.ts).
		crew: type({
			id: "number",
			name: "string",
			job: "string",
			department: "string",
			profile_path: "string | null",
		}).array(),
	},
});

export type TmdbMovieResponse = typeof TmdbMovieResponseSchema.infer;

export const TmdbTvResponseSchema = type({
	id: "number",
	name: "string",
	adult: "boolean",
	overview: "string | null",
	status: "string",
	first_air_date: "string | null",
	poster_path: "string | null",
	backdrop_path: "string | null",
	number_of_episodes: "number | null",
	number_of_seasons: "number | null",
	networks: type({ id: "number", name: "string" }).array(),
	original_language: "string | null",
	vote_average: "number | null",
	popularity: "number | null",
	origin_country: "string[]",
	genres: type({
		id: "number",
		name: "string",
	}).array(),
	production_companies: type({
		id: "number",
		name: "string",
		logo_path: "string | null",
		origin_country: "string",
	}).array(),
	production_countries: type({
		iso_3166_1: "string",
		name: "string",
	}).array(),
	"keywords?": { results: TmdbKeyword.array() },
	"videos?": { results: TmdbVideo.array() },
	// A distinct top-level field, not a crew job — backs a TV show's "by ..." byline (tv-show-credits.ts).
	created_by: type({
		id: "number",
		name: "string",
		profile_path: "string | null",
	}).array(),
	// aggregate_credits merges cast/crew across whole run; plain credits only current season.
	aggregate_credits: {
		// order is deliberately not read — aggregate_credits' order doesn't reflect billing prominence
		// (e.g. BoJack's Will Arnett, 76 episodes, comes back at order 67). Ranked by total_episode_count instead.
		cast: type({
			id: "number",
			name: "string",
			profile_path: "string | null",
			total_episode_count: "number",
			roles: type({
				character: "string",
			}).array(),
		}).array(),
		crew: type({
			id: "number",
			name: "string",
			department: "string",
			profile_path: "string | null",
			jobs: type({
				job: "string",
			}).array(),
		}).array(),
	},
});

export type TmdbTvResponse = typeof TmdbTvResponseSchema.infer;

// /person/{id} — used by backfill-person-photos.ts; minimal (id + profile_path) since that's all it needs.
export const TmdbPersonResponseSchema = type({
	id: "number",
	profile_path: "string | null",
});

export type TmdbPerson = typeof TmdbPersonResponseSchema.infer;

// /search/movie and /search/tv return a lightweight {results: [...]} shape, much smaller than the full detail objects.
const TmdbMovieSearchResultSchema = type({
	id: "number",
	title: "string",
	poster_path: "string | null",
	release_date: "string | null",
});

export type TmdbMovieSearchResult = typeof TmdbMovieSearchResultSchema.infer;

export const TmdbMovieSearchResponseSchema = type({
	results: TmdbMovieSearchResultSchema.array(),
});

const TmdbTvSearchResultSchema = type({
	id: "number",
	name: "string",
	poster_path: "string | null",
	first_air_date: "string | null",
});

export type TmdbTvSearchResult = typeof TmdbTvSearchResultSchema.infer;

export const TmdbTvSearchResponseSchema = type({
	results: TmdbTvSearchResultSchema.array(),
});

// Movies use data.title, TV shows use data.name — both optional since a
// translation entry commonly has one field filled and not the other.
export const TmdbTranslationsResponseSchema = type({
	translations: type({
		iso_639_1: "string",
		iso_3166_1: "string",
		data: type({
			"title?": "string",
			"name?": "string",
			"overview?": "string",
			"tagline?": "string",
		}),
	}).array(),
});

// Only what ranking similar movies needs. Separate from TmdbMovieResponseSchema, which rejects movies without a poster.
export const TmdbMovieTraitsSchema = type({
	id: "number",
	title: "string",
	"release_date?": "string | null",
	original_language: "string | null",
	"origin_country?": "string[]",
	"belongs_to_collection?": type({ id: "number" }).or("null"),
	genres: type({ name: "string" }).array(),
	production_companies: type({ id: "number" }).array(),
	credits: {
		cast: type({ id: "number", order: "number" }).array(),
		crew: type({ id: "number", job: "string" }).array(),
	},
	keywords: { keywords: TmdbKeyword.array() },
	translations: TmdbTranslationsResponseSchema,
});

export type TmdbMovieTraits = typeof TmdbMovieTraitsSchema.infer;

export const TmdbImagesResponseSchema = type({
	id: "number",
	posters: type({
		file_path: "string",
		width: "number",
		height: "number",
		vote_average: "number",
		iso_639_1: "string | null",
	}).array(),
	backdrops: type({
		file_path: "string",
		width: "number",
		height: "number",
		vote_average: "number",
		iso_639_1: "string | null",
	}).array(),
});

export type TmdbImagesResponse = typeof TmdbImagesResponseSchema.infer;
