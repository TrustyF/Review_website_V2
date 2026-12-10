import { EnrichmentStatus, MediaType } from "@prisma/client";
import { dbPublic } from "@/server/db/client";
import { toMediaCardRecord, toMediaRecord } from "@/components/media/types";
import {
	EXPLORE_MIN_RATING,
	type ExploreMovie,
	moodsFor,
} from "./explore-moods";

// Every movie good enough to suggest; the picker narrows it down client-side.
export async function loadExploreMovies(): Promise<ExploreMovie[]> {
	const raw = await dbPublic.media.findMany({
		where: {
			type: MediaType.MOVIE,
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
	return raw.map((m) => {
		const media = toMediaCardRecord(toMediaRecord(m));
		return {
			media,
			moods: moodsFor(
				media.genres,
				m.mediaKeywords.map((mk) => mk.keyword.name),
			),
		};
	});
}
