import { MovieFormat } from "@prisma/client";
import type { TmdbMovieResponse } from "@/server/tmdb/schema";

// TMDB keywords that mark a recorded stage show; kept in step with the add_movie_format backfill.
const STAGE_KEYWORDS = new Set([
	"filmed play",
	"filmed theater",
	"live theatre",
	"live performance",
]);

// A best guess from TMDB's genres and keywords; stage wins, since concert films can also be tagged Documentary.
export function detectMovieFormat(data: TmdbMovieResponse): MovieFormat {
	const keywords = data.keywords?.keywords ?? [];
	if (keywords.some((k) => STAGE_KEYWORDS.has(k.name.toLowerCase()))) {
		return MovieFormat.STAGE;
	}
	if (data.genres.some((g) => g.name === "Documentary")) {
		return MovieFormat.DOCUMENTARY;
	}
	return MovieFormat.FILM;
}
