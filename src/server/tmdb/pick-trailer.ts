import type { TmdbVideoInput } from "@/server/tmdb/schema";

// TMDB files re-release promos, ticket spots and later seasons under "Trailer" too.
const PROMO =
	/anniversary|blu-?ray|steelbook|\bdvd\b|\bvhs\b|own it|tickets|back in|returning to|now available|coming soon|sneak pe[ae]k|first look|retrospective|\bfest\b|sign language|audio descri|\b\d+ sec|alternate ending/i;
const LATER_SEASON = /\b(?:season|saison|part|set)\s*(?:[2-9]|1\d|finale?)\b/i;
const VARIANT = /teaser|final|countdown|comic-?con|\buk\b|red band|nsfw|short/i;
const OFFICIAL_NAME = /official|officielle/i;
// "VF" only: VOST cuts are subtitled originals.
const FRENCH_DUB = /\bVF\b/;

function score({ type, official, name }: TmdbVideoInput): number {
	return (
		(type === "Trailer" ? 8 : 0) +
		(official ? 4 : 0) +
		(OFFICIAL_NAME.test(name) ? 2 : 0) +
		(FRENCH_DUB.test(name) ? 1 : 0) -
		(VARIANT.test(name) ? 3 : 0) -
		(PROMO.test(name) ? 7 : 0) -
		(LATER_SEASON.test(name) ? 7 : 0)
	);
}

// Ties go to the earliest upload: the first trailer, and season 1 for a show.
function bestKey(videos: TmdbVideoInput[], language: string): string | null {
	const [best] = videos
		.filter(
			(v) =>
				v.iso_639_1 === language &&
				v.site === "YouTube" &&
				(v.type === "Trailer" || v.type === "Teaser"),
		)
		.sort(
			(a, b) =>
				score(b) - score(a) || a.published_at.localeCompare(b.published_at),
		);
	return best?.key ?? null;
}

export function pickTrailers(videos: TmdbVideoInput[] = []) {
	return {
		trailerKey: bestKey(videos, "en"),
		trailerKeyFr: bestKey(videos, "fr"),
	};
}
