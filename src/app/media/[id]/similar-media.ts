import { mediaKindOf } from "@/lib/media-kind";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db, dbPublic } from "@/server/db/client";
import { mediaCacheTag } from "@/server/cache/media-cache-tag";
import {
	MediaCardRecord,
	toMediaCardRecord,
	toMediaRecord,
} from "@/components/media/types";
import {
	CREDIT_FILTER,
	outsideCollection,
	rankSimilar,
	type ScoredId,
	type SimilarScore,
} from "@/server/similar/rank-similar";

async function querySimilarIds(mediaId: number): Promise<ScoredId[]> {
	const source = await db.media.findUnique({
		where: { id: mediaId },
		select: {
			type: true,
			isAdult: true,
			review: { select: { difficulty: true } },
			countryId: true,
			releaseDate: true,
			movie: {
				select: { collectionId: true, originalLanguage: true, format: true },
			},
			tvShow: { select: { originalLanguage: true } },
			mediaGenres: { select: { genreId: true } },
			mediaKeywords: { select: { keywordId: true } },
			credits: {
				where: CREDIT_FILTER,
				select: {
					personId: true,
					companyId: true,
					role: { select: { name: true } },
				},
			},
		},
	});
	if (!source) return [];
	return rankSimilar({
		mediaId,
		type: mediaKindOf(source.type, source.movie?.format),
		isAdult: source.isAdult,
		difficulty: source.review?.difficulty ?? 0,
		countryId: source.countryId,
		releaseDate: source.releaseDate,
		language:
			source.movie?.originalLanguage ?? source.tvShow?.originalLanguage ?? null,
		collectionId: source.movie?.collectionId ?? null,
		genreIds: source.mediaGenres.map((g) => g.genreId),
		keywordIds: source.mediaKeywords.map((k) => k.keywordId),
		credits: source.credits,
	});
}

// Only ids + scores are cached: card records carry Dates that unstable_cache's JSON round trip would flatten.
const getSimilarIds = (mediaId: number) =>
	unstable_cache(
		() => querySimilarIds(mediaId),
		["media-similar-v8", String(mediaId)],
		{ tags: [mediaCacheTag(mediaId)], revalidate: 3600 },
	)();

export type SimilarItem = { media: MediaCardRecord; score: SimilarScore };

export const getSimilarMedia = cache(
	async (mediaId: number): Promise<SimilarItem[]> => {
		const [scored, source] = await Promise.all([
			getSimilarIds(mediaId),
			db.movie.findUnique({
				where: { mediaID: mediaId },
				select: { collectionId: true },
			}),
		]);
		if (scored.length === 0) return [];
		const raw = await dbPublic.media.findMany({
			where: {
				id: { in: scored.map((s) => s.id) },
				// Repeated uncached: the cached ids can predate this movie's collection being set.
				...outsideCollection(source?.collectionId),
			},
			include: {
				movie: true,
				tvShow: true,
				manga: true,
				comic: true,
				game: true,
				book: true,
				review: true,
			},
		});
		// findMany ignores `in` order; restore the ranked one.
		const byId = new Map(raw.map((m) => [m.id, m]));
		return scored.flatMap(({ id, score }) => {
			const m = byId.get(id);
			return m ? [{ media: toMediaCardRecord(toMediaRecord(m)), score }] : [];
		});
	},
);
