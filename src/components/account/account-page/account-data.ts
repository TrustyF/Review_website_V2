import { db } from "@/server/db/client";
import {
	type MediaCardRecord,
	toMediaCardRecord,
	toMediaRecord,
} from "@/components/media/types";
import { displayName } from "@/lib/display-name";
import { type MediaKind, mediaKindOf } from "@/lib/media-kind";

const MEDIA_INCLUDE = {
	movie: true,
	tvShow: true,
	manga: true,
	comic: true,
	game: true,
	book: true,
	review: true,
	mediaGenres: { include: { genre: true } },
} as const;

export type AccountList = {
	id: number;
	title: string;
	thumbnail: string | null;
	itemCount: number;
};

export type AccountPageData = {
	heading: string;
	email: string | null;
	image: string | null;
	watchlistCards: MediaCardRecord[];
	recentSeenCards: MediaCardRecord[];
	seenCount: number;
	lists: AccountList[];
	listCount: number;
	hasPendingRequest: boolean;
	memberSince: Date;
	// What the seen titles are made of, biggest first.
	seenMix: { kind: MediaKind; count: number }[];
	topGenres: string[];
};

const TOP_GENRES = 5;

function tally<T>(values: T[]): [T, number][] {
	const counts = new Map<T, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1]);
}

// Everything /account shows, for one signed-in user.
export async function getAccountPageData(
	userId: string,
	session: { name?: string | null; email?: string | null },
	locale: string,
): Promise<AccountPageData | null> {
	const user = await db.user.findUnique({
		where: { id: userId },
		select: { image: true, username: true, createDate: true },
	});
	if (!user) return null;

	const [watchlistItems, seenItems, allSeen, lists, pendingRequest] =
		await Promise.all([
			db.watchlistItem.findMany({
				where: { userId, media: { isDeleted: false } },
				orderBy: { addedAt: "desc" },
				include: { media: { include: MEDIA_INCLUDE } },
			}),
			db.watchedItem.findMany({
				where: { userId, media: { isDeleted: false } },
				orderBy: { watchedAt: "desc" },
				take: 16,
				include: { media: { include: MEDIA_INCLUDE } },
			}),
			// Every seen title, but only what the mix and genres need.
			db.watchedItem.findMany({
				where: { userId, media: { isDeleted: false } },
				select: {
					media: {
						select: {
							type: true,
							movie: { select: { format: true } },
							mediaGenres: { select: { genre: { select: { name: true } } } },
						},
					},
				},
			}),
			db.list.findMany({
				// Empty ones are still being put together (see list-detail-page.tsx).
				where: { targetUserId: userId, items: { some: {} } },
				include: { _count: { select: { items: true } } },
				orderBy: { createDate: "desc" },
			}),
			db.recommendationRequest.findFirst({
				where: { userId, status: "PENDING" },
				select: { id: true },
			}),
		]);

	return {
		heading: displayName({
			username: user.username,
			name: session.name ?? null,
			email: session.email ?? null,
		}),
		email: session.email ?? null,
		image: user.image,
		watchlistCards: watchlistItems.map((item) =>
			toMediaCardRecord(toMediaRecord(item.media)),
		),
		recentSeenCards: seenItems.map((item) =>
			toMediaCardRecord(toMediaRecord(item.media)),
		),
		seenCount: allSeen.length,
		lists: lists.map((list) => ({
			id: list.id,
			// Falls back to English when untranslated, like Review.bodyFr.
			title: locale === "fr" ? (list.titleFr ?? list.title) : list.title,
			thumbnail: list.thumbnail,
			itemCount: list._count.items,
		})),
		listCount: lists.length,
		hasPendingRequest: pendingRequest !== null,
		memberSince: user.createDate,
		seenMix: tally(
			allSeen.map(({ media }) => mediaKindOf(media.type, media.movie?.format)),
		).map(([kind, count]) => ({ kind, count })),
		topGenres: tally(
			allSeen.flatMap(({ media }) =>
				media.mediaGenres.map((g) => g.genre.name),
			),
		)
			.slice(0, TOP_GENRES)
			.map(([name]) => name),
	};
}
