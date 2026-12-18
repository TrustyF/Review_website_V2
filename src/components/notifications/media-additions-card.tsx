"use client";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import { listDateFormatterFor } from "@/lib/format-list-date";
import {
	AdditionsListThumb,
	AdditionsPoster,
	GroupedAdditionsCard,
} from "./grouped-additions-card";

// Shared shape between NotificationEntry and ActivityFeedEntry — readAt/onRead are
// notification-only (activity feed has no read state, so `unread` there is always false).
type MediaGroupEntry = {
	id: string | number;
	createdAt: Date;
	readAt?: Date | null;
	media: {
		id: number;
		title: string;
		titleFr: string | null;
		posterSrc: string;
	} | null;
	groupedLists?: { id: number; title: string; thumbnail: string | null }[];
};

// Inverse of ListAdditionsCard: one media item added to multiple lists same day
export function MediaAdditionsCard<T extends MediaGroupEntry>({
	entry,
	index,
	onRead,
}: {
	entry: T;
	index: number;
	onRead?: (entry: T) => void;
}) {
	const dict = useDictionary();
	const locale = useLocale();
	const media = entry.media;
	if (!media) return null;
	const groupedLists = entry.groupedLists ?? [];
	// Falls back to English when untranslated, like MediaTitle.
	const title = locale === "fr" ? (media.titleFr ?? media.title) : media.title;

	return (
		<GroupedAdditionsCard
			index={index}
			href={`/media/${media.id}`}
			unread={entry.readAt === null}
			onRead={() => onRead?.(entry)}
			image={<AdditionsPoster src={media.posterSrc} />}
			imageShape="poster"
			title={title}
			date={listDateFormatterFor(locale).format(entry.createdAt)}
			caption={dict.notifications.mediaAdditionsCaption(groupedLists.length)}
			itemMinWidth="5rem"
			items={groupedLists.map((list) => (
				<AdditionsListThumb
					key={list.id}
					src={list.thumbnail}
					title={list.title}
				/>
			))}
		/>
	);
}
