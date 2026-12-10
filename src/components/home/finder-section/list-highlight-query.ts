import { EnrichmentStatus } from "@prisma/client";
import { db } from "@/server/db/client";
import { toPosterSrc } from "@/server/resolvers/asset-paths";
import { sample } from "@/components/home/home-rotation";
import { isRecentlyReviewed } from "@/components/media/types";
import type { FeaturedListItem } from "./featured-list-row";

// Enough for a full stack at desktop width; FeaturedListRow shows as many as fit.
const HIGHLIGHT_COUNT = 10;

export type ListHighlight = {
	id: number;
	title: string;
	titleFr: string | null;
	description: string | null;
	descriptionFr: string | null;
	thumbnail: string | null;
	itemCount: number;
	items: FeaturedListItem[];
};

const VISIBLE_MEDIA = {
	isDeleted: false,
	isAdult: false,
	enrichmentStatus: EnrichmentStatus.DONE,
	posterPath: { not: null },
};

// A random handful from a public list, kept in list order; null when the list is gone, private or empty.
export async function loadListHighlight(
	listId: number,
): Promise<ListHighlight | null> {
	const list = await db.list.findFirst({
		where: { id: listId, targetUserId: null },
		select: {
			id: true,
			title: true,
			titleFr: true,
			description: true,
			descriptionFr: true,
			thumbnail: true,
			items: {
				where: { media: VISIBLE_MEDIA },
				orderBy: { rank: "asc" },
				select: {
					media: {
						select: {
							id: true,
							title: true,
							titleFr: true,
							posterPath: true,
							review: {
								select: {
									rating: true,
									createDate: true,
									reviewDate: true,
									difficulty: true,
								},
							},
						},
					},
				},
			},
		},
	});
	if (!list || list.items.length === 0) return null;

	const picked = new Set(
		sample(
			list.items.map((item) => item.media.id),
			HIGHLIGHT_COUNT,
		),
	);
	const items = list.items
		.filter((item) => picked.has(item.media.id))
		.map(({ media }) => ({
			id: media.id,
			title: media.title,
			titleFr: media.titleFr,
			posterSrc: toPosterSrc(media.id, media.posterPath),
			difficulty: media.review?.difficulty ?? null,
			// Same rule as toMediaRecord: watched date only counts once rated.
			isNew: isRecentlyReviewed(
				media.review?.rating != null ? media.review.createDate : null,
				media.review?.reviewDate,
			),
		}));

	return {
		id: list.id,
		title: list.title,
		titleFr: list.titleFr,
		description: list.description,
		descriptionFr: list.descriptionFr,
		thumbnail: list.thumbnail,
		itemCount: list.items.length,
		items,
	};
}
