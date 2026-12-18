"use client";
import { useState } from "react";
import { MediaRecord } from "@/components/media/types";
import { PersonalMediaGrid } from "@/components/media/media-grids/personal-media-grid/personal-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import {
	addToWatchlist,
	removeFromWatchlist,
} from "@/components/watchlist/watchlist-actions";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { showError, showSuggestion } from "@/components/ui/notice/notice-store";
import styles from "./watchlist-grid.module.sass";
import { Clickable } from "@/components/ui/clickable";

type Props = {
	media: MediaRecord[];
};

// No isAdmin gate needed — being signed in and viewing /watchlist is itself the permission.
export function WatchlistGrid({ media }: Props) {
	const dict = useDictionary();
	const [removingId, setRemovingId] = useState<number | null>(null);

	async function handleRemove(mediaId: number, title: string) {
		setRemovingId(mediaId);
		try {
			await removeFromWatchlist(mediaId);
			showSuggestion(dict.watchlist.removed(title), {
				label: dict.common.undo,
				onClick: () => {
					addToWatchlist(mediaId).catch(() =>
						showError(dict.errors.watchlistFailed),
					);
				},
			});
		} catch {
			showError(dict.errors.watchlistFailed);
		} finally {
			setRemovingId(null);
		}
	}

	return (
		<MediaCardDisplayProvider showWatchlistPill={false}>
			<PersonalMediaGrid
				media={media}
				addedLabel={dict.media.sort.dateAdded}
				renderOverlay={(item) => (
					<Clickable
						className={styles.remove_button}
						data-reveal-on-hover
						aria-label={dict.watchlist.removeFromWatchlist(item.title)}
						disabled={removingId === item.id}
						onClick={() => handleRemove(item.id, item.title)}>
						×
					</Clickable>
				)}
			/>
		</MediaCardDisplayProvider>
	);
}
