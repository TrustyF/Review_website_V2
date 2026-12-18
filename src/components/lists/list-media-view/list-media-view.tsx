"use client";
import { MediaCardRecord, MediaRecord } from "@/components/media/types";
import { RatedTierGrid } from "@/components/media/media-grids/rated-tier-grid/rated-tier-grid";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { useIsAdmin } from "@/lib/use-is-admin";
import { useIsMobileViewport } from "@/lib/use-is-mobile-viewport";
import { useListItemRemoval } from "@/components/lists/use-list-item-removal";
import { useMediaFilter } from "@/components/media/media-grids/media-filter/use-media-filter";
import { SeenBadge } from "@/components/watched/seen-badge/seen-badge";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import styles from "./list-media-view.module.sass";
import { Clickable } from "@/components/ui/clickable";

type Props = {
	listId: number;
	media: MediaRecord[];
	sortMode: "RATED" | "UNSORTED";
	// Read-only "already seen" badge, keyed by media id — see list-detail-page.tsx.
	seenMediaIds?: Set<number> | undefined;
};

// Handles the two non-RANKED sort modes (TierList covers RANKED); RATED reuses RatedTierGrid, UNSORTED reuses LazyMediaGrid directly. Neither grid has a built-in "remove from list", so it's supplied via renderOverlay — the seen badge rides along in the same slot.
export function ListMediaView({
	listId,
	media,
	sortMode,
	seenMediaIds,
}: Props) {
	const dict = useDictionary();
	const sessionIsAdmin = useIsAdmin();
	const isMobileViewport = useIsMobileViewport();
	// Mobile admin edits are intentionally unsupported.
	const isAdmin = sessionIsAdmin && !isMobileViewport;
	const { removingId, handleRemove } = useListItemRemoval(listId);
	const { filteredMedia } = useMediaFilter(media);

	const renderOverlay = (item: MediaCardRecord) => (
		<>
			{seenMediaIds?.has(item.id) && (
				<SeenBadge type={item.type} className={styles.seen_badge} />
			)}
			{isAdmin && (
				<Clickable
					className={styles.remove_button}
					data-reveal-on-hover
					aria-label={`Remove ${item.title} from list`}
					disabled={removingId === item.id}
					onClick={() => handleRemove(item.id)}>
					×
				</Clickable>
			)}
		</>
	);

	return (
		<div className={styles.wrapper}>
			{/* Posters only, like the catalog pages and ranked lists. */}
			<MediaCardDisplayProvider showTitle={false}>
				{filteredMedia.length === 0 ? (
					<p className={styles.empty}>{dict.media.filter.noMatches}</p>
				) : sortMode === "RATED" ? (
					<RatedTierGrid media={filteredMedia} renderOverlay={renderOverlay} />
				) : (
					<LazyMediaGrid items={filteredMedia} renderOverlay={renderOverlay} />
				)}
			</MediaCardDisplayProvider>
		</div>
	);
}
