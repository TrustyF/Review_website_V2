import { EnrichmentStatus } from "@prisma/client";
import { mediaKindWhere } from "@/lib/media-kind";
import { dbPublic } from "@/server/db/client";
import { toMediaCardRecord, toMediaRecord } from "@/components/media/types";
import {
	EXPLORE_MIN_RATING,
	type ExploreMovie,
	moodsFor,
	pickWeight,
} from "./explore-moods";

// Every movie good enough to suggest; the picker narrows it down client-side.
export async function loadExploreMovies(): Promise<ExploreMovie[]> {
	const raw = await dbPublic.media.findMany({
		where: {
			...mediaKindWhere("MOVIE"),
			enrichmentStatus: EnrichmentStatus.DONE,
			isAdult: false,
			review: { rating: { gte: EXPLORE_MIN_RATING } },
		},
		include: {
			movie: true,
			review: true,
			mediaGenres: { include: { genre: true } },
			// Moods are worked out here, so keywords never reach the client.
			mediaKeywords: { include: { keyword: true } },
		},
		orderBy: { id: "asc" },
	});
	// By rank, not value: a few blockbusters' scores dwarf everyone else's.
	const byPopularity = raw
		.map((m) => ({ id: m.id, popularity: m.movie?.popularity ?? 0 }))
		.sort((a, b) => a.popularity - b.popularity);
	const popularityRanks = new Map(
		byPopularity.map(({ id }, i) => [
			id,
			i / Math.max(1, byPopularity.length - 1),
		]),
	);
	return raw.map((m) => {
		const media = toMediaCardRecord(toMediaRecord(m));
		return {
			media,
			moods: moodsFor(
				media.genres,
				m.mediaKeywords.map((mk) => mk.keyword.name),
			),
			weight: pickWeight(m.publicRating, popularityRanks.get(m.id) ?? 0),
		};
	});
}
