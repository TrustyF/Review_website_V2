"use client";
import { useState } from "react";
import {
	NOTIFICATION_TYPE_ICON,
	getNotificationHref,
	getNotificationRowContent,
} from "@/components/notifications/notification-content";
import {
	markAllNotificationsRead,
	markNotificationsRead,
} from "@/components/notifications/notification-actions";
import type { NotificationEntry } from "@/components/notifications/notification-actions";
import {
	refreshUnreadCount,
	useUnreadCountStore,
} from "@/components/notifications/unread-count-store";
import { useLazyReveal } from "@/components/media/media-grids/lazy-media-grid/use-lazy-reveal";
import { TimelineList } from "@/components/activity/activity-feed/timeline-list";
import { TimelineRow } from "@/components/activity/activity-feed/timeline-row";
import { ListAdditionsCard } from "@/components/notifications/list-additions-card";
import { MediaAdditionsCard } from "@/components/notifications/media-additions-card";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { listDateFormatterFor } from "@/lib/format-list-date";
import styles from "./notification-feed.module.sass";

// Dialed separately from useLazyReveal's own 24-item default, same reasoning
// as ACTIVITY_BATCH_SIZE — a notification row is a different shape than a grid card.
const NOTIFICATION_BATCH_SIZE = 10;

function NotificationRow({
	entry,
	index,
	onRead,
	dict,
	dateFormatter,
}: {
	entry: NotificationEntry;
	index: number;
	onRead: (entry: NotificationEntry) => void;
	dict: Dictionary;
	dateFormatter: Intl.DateTimeFormat;
}) {
	const { target, action, value } = getNotificationRowContent(entry, dict);
	// href is null when the linked list has since been deleted — TimelineRow still
	// renders a clickable (mark-read) span so a notification never just vanishes.
	const href = getNotificationHref(entry);
	const unread = entry.readAt === null;

	return (
		<TimelineRow
			index={index}
			icon={NOTIFICATION_TYPE_ICON[entry.type]}
			posterSrc={entry.media?.posterSrc}
			target={target}
			date={dateFormatter.format(entry.createdAt)}
			action={action}
			value={value}
			href={href}
			{...(unread ? { onMouseEnter: () => onRead(entry) } : {})}
			unread={unread}
		/>
	);
}

export function NotificationFeed({
	notifications,
}: {
	notifications: NotificationEntry[];
}) {
	const dict = useDictionary();
	const locale = useLocale();
	const dateFormatter = listDateFormatterFor(locale);
	// Optimistic local readAt overlay — revalidatePath only refreshes this page on
	// its next server render, not props this client component is already mounted with.
	const [readOverrides, setReadOverrides] = useState<Set<number>>(new Set());
	const entries = notifications.map((entry) =>
		readOverrides.has(entry.id) && entry.readAt === null
			? { ...entry, readAt: new Date() }
			: entry,
	);
	const hasUnread = entries.some((entry) => entry.readAt === null);

	// Same reveal-more-on-scroll pattern as ActivityFeed — avoids mounting
	// every notification up front.
	const { visibleCount, sentinelRef } = useLazyReveal(
		entries,
		"notifications",
		NOTIFICATION_BATCH_SIZE,
	);
	const visibleEntries = entries.slice(0, visibleCount);

	function markRead(entry: NotificationEntry) {
		const ids = [entry.id, ...(entry.groupedIds ?? [])];
		setReadOverrides((prev) => {
			const next = new Set(prev);
			for (const id of ids) next.add(id);
			return next;
		});
		// Re-counted server-side: a grouped row's ids may already be partly read.
		void markNotificationsRead(ids)
			.then(refreshUnreadCount)
			.catch(() => {});
	}

	function markAllRead() {
		setReadOverrides(new Set(notifications.map((entry) => entry.id)));
		useUnreadCountStore.getState().setCount(0);
		// Re-counted even on failure, so the optimistic 0 can't stick if the write didn't land.
		void markAllNotificationsRead()
			.catch(() => {})
			.then(refreshUnreadCount)
			.catch(() => {});
	}

	if (entries.length === 0) {
		return <p className={styles.empty}>{dict.notifications.empty}</p>;
	}

	return (
		<>
			{hasUnread && (
				<Clickable className={styles.mark_all} onClick={markAllRead}>
					{dict.notifications.markAllRead}
				</Clickable>
			)}
			<TimelineList
				entries={visibleEntries}
				rowGap="3rem"
				monthSpacer
				renderRow={(entry, index) => {
					if (entry.groupedMedia && entry.groupedMedia.length > 0) {
						return (
							<ListAdditionsCard
								key={entry.id}
								entry={entry}
								index={index}
								onRead={markRead}
							/>
						);
					}
					if (entry.groupedLists && entry.groupedLists.length > 0) {
						return (
							<MediaAdditionsCard
								key={entry.id}
								entry={entry}
								index={index}
								onRead={markRead}
							/>
						);
					}
					return (
						<NotificationRow
							key={entry.id}
							entry={entry}
							index={index}
							onRead={markRead}
							dict={dict}
							dateFormatter={dateFormatter}
						/>
					);
				}}
			/>
			{visibleCount < entries.length && (
				<div className={styles.sentinel} ref={sentinelRef} />
			)}
		</>
	);
}
