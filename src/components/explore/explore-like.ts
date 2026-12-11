// Shared by the server queries and the client search; only type imports from the server here.
import type { SimilarScore } from "@/server/similar/rank-similar";

// One row in the movie search's menu. `id` is TMDB's, since most of these aren't in the catalog.
export type MovieSuggestion = {
	id: number;
	title: string;
	year: number | null;
	posterSrc: string | null;
};

// The movie the suggestions are based on, with the catalog ids of every rated one that's close enough, closest first.
export type LikedMovie = {
	id: number;
	title: string;
	rankedIds: number[];
	// What the closest suggestions share with it, strongest first.
	traits: LikedTrait[];
	// Dev only: each ranked id's points, by id.
	scores?: Record<number, SimilarScore>;
};

export type LikedTraitKind =
	| "genre"
	| "keyword"
	| "person"
	| "studio"
	| "language"
	| "country";
export type LikedTrait = {
	key: string;
	kind: LikedTraitKind;
	label: string;
	// The ranked results that share it, for filtering by it.
	mediaIds: number[];
};

export function parseLikedId(value: string | null | undefined): number | null {
	// At most 9 digits, so it always fits TMDB's integer ids.
	return value && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}
