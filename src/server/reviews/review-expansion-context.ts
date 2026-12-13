import { mediaKindOf } from "@/lib/media-kind";
import type { ExpansionMedia, StyleSample } from "@/lib/review-expansion";
import { EXAMPLE_NOTES } from "@/lib/review-expansion-notes";
import { db } from "@/server/db/client";

// Only reviews from before the "Write it out" button existed count as style samples: later ones
// may be AI-expanded, and the style would drift toward the model's own.
const STYLE_SAMPLES_BEFORE = new Date("2026-12-13");

const CAST_SIZE = 12;

const MEDIA_SELECT = {
	title: true,
	type: true,
	releaseDate: true,
	movie: { select: { format: true } },
} as const;

type MediaRow = {
	title: string;
	type: Parameters<typeof mediaKindOf>[0];
	releaseDate: Date | null;
	movie: { format: Parameters<typeof mediaKindOf>[1] } | null;
};

function toExpansionMedia(
	media: MediaRow,
	rating: number | null,
): ExpansionMedia {
	const kind = mediaKindOf(media.type, media.movie?.format);
	return {
		title: media.title,
		kind: kind === "TVSHOW" ? "TV show" : kind.toLowerCase(),
		year: media.releaseDate?.getFullYear() ?? null,
		rating,
	};
}

export async function getExpansionContext(mediaId: number): Promise<{
	media: ExpansionMedia;
	cast: string[];
	samples: StyleSample[];
}> {
	const [media, reviews] = await Promise.all([
		db.media.findUniqueOrThrow({
			where: { id: mediaId },
			select: {
				...MEDIA_SELECT,
				review: { select: { rating: true } },
				credits: {
					where: { character: { not: null }, personId: { not: null } },
					orderBy: { order: "asc" },
					take: CAST_SIZE,
					select: { character: true, person: { select: { name: true } } },
				},
			},
		}),
		db.review.findMany({
			where: {
				reviewDate: { lt: STYLE_SAMPLES_BEFORE },
				body: { not: null },
				mediaId: { not: mediaId },
			},
			// Fixed order, so the prompt stays identical between calls and can be cached.
			orderBy: { id: "asc" },
			select: {
				mediaId: true,
				body: true,
				rating: true,
				media: { select: MEDIA_SELECT },
			},
		}),
	]);
	return {
		media: toExpansionMedia(media, media.review?.rating ?? null),
		cast: media.credits.map(
			({ character, person }) => `${person?.name} as ${character}`,
		),
		samples: reviews.map((review) => ({
			...toExpansionMedia(review.media, review.rating),
			body: review.body ?? "",
			notes: EXAMPLE_NOTES[review.mediaId],
		})),
	};
}
