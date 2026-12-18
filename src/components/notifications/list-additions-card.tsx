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
type ListGroupEntry = {
	id: string | number;
	createdAt: Date;
	readAt?: Date | null;
	list: {
		id: number;
		title: string;
		titleFr: string | null;
		thumbnail: string | null;
	} | null;
	groupedMedia?: { id: number; title: string; posterSrc: string }[];
	// The list's own creation folded into this same-day group — see
	// activity-actions.ts/notification-actions.ts's own groupSameDayListAdditions.
	listCreated?: boolean;
};

// Renders LIST_ITEM_ADDED group with header and poster grid; requires groupedMedia.
export function ListAdditionsCard<T extends ListGroupEntry>({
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
	const list = entry.list;
	if (!list) return null;
	const groupedMedia = entry.groupedMedia ?? [];
	// Falls back to English when untranslated, like MediaTitle.
	const title = locale === "fr" ? (list.titleFr ?? list.title) : list.title;

	return (
		<GroupedAdditionsCard
			index={index}
			href={`/lists/${list.id}`}
			unread={entry.readAt === null}
			onRead={() => onRead?.(entry)}
			image={<AdditionsListThumb src={list.thumbnail} title={title} />}
			imageShape="banner"
			title={title}
			date={listDateFormatterFor(locale).format(entry.createdAt)}
			caption={dict.notifications.listAdditionsCaption(
				entry.listCreated ?? false,
				groupedMedia.length,
			)}
			itemMinWidth="3.5rem"
			items={groupedMedia.map((media) => (
				<AdditionsPoster key={media.id} src={media.posterSrc} />
			))}
		/>
	);
}
