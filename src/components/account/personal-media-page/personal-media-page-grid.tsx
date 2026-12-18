"use client";
import { useEffect, useRef } from "react";
import { MediaRecord } from "@/components/media/types";
import { PersonalMediaGrid } from "@/components/media/media-grids/personal-media-grid/personal-media-grid";
import { CornerRemoveButton } from "@/components/media/media-grids/corner-remove-button/corner-remove-button";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { useWatched } from "@/components/watched/watched-context";
import { useWatchlist } from "@/components/watchlist/watchlist-context";
import { showError, showSuggestion } from "@/components/ui/notice/notice-store";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./personal-media-page.module.sass";

export type PersonalMediaKind = "seen" | "watchlist";

type Props = {
	kind: PersonalMediaKind;
	media: MediaRecord[];
};

// Removal goes through the shared context, so the card drops out at once (and comes back if the save fails).
export function PersonalMediaPageGrid({ kind, media }: Props) {
	const dict = useDictionary();
	const watched = useWatched();
	const watchlist = useWatchlist();
	const store =
		kind === "seen"
			? {
					ready: watched.ready,
					has: watched.isWatched,
					toggle: watched.toggle,
					restore: watched.markMany,
				}
			: {
					ready: watchlist.ready,
					has: watchlist.isInWatchlist,
					toggle: watchlist.toggle,
					restore: watchlist.addMany,
				};
	const text =
		kind === "seen"
			? {
					empty: dict.seen.empty,
					addedLabel: dict.media.sort.dateSeen,
					removeLabel: dict.seen.unmark,
					removed: dict.seen.unmarked,
					failed: dict.errors.watchedFailed,
				}
			: {
					empty: dict.watchlist.empty,
					addedLabel: dict.media.sort.dateAdded,
					removeLabel: dict.watchlist.removeFromWatchlist,
					removed: dict.watchlist.removed,
					failed: dict.errors.watchlistFailed,
				};

	// Undo runs after later renders, so it needs the current store, not this render's.
	const storeRef = useRef(store);
	useEffect(() => {
		storeRef.current = store;
	});
	const remaining = store.ready ? media.filter((m) => store.has(m.id)) : media;

	function handleRemove(item: { id: number; title: string }) {
		store.toggle(item.id);
		showSuggestion(text.removed(item.title), {
			label: dict.common.undo,
			onClick: () => {
				storeRef.current.restore([item.id]).catch(() => showError(text.failed));
			},
		});
	}

	if (remaining.length === 0)
		return <p className={styles.empty}>{text.empty}</p>;

	return (
		<MediaCardDisplayProvider showWatchlistPill={false}>
			<PersonalMediaGrid
				media={remaining}
				addedLabel={text.addedLabel}
				renderOverlay={(item) => (
					<CornerRemoveButton
						aria-label={text.removeLabel(item.title)}
						onClick={() => handleRemove(item)}
					/>
				)}
			/>
		</MediaCardDisplayProvider>
	);
}
