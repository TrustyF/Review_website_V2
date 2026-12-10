"use client";
import { MediaRecord } from "@/components/media/types";
import { PersonalMediaGrid } from "@/components/media/media-grids/personal-media-grid/personal-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { useWatched } from "@/components/watched/watched-context";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./seen-page.module.sass";

// Unmarking goes through the shared watched context, so the card drops out at once (and comes back if the save fails).
export function SeenGrid({ media }: { media: MediaRecord[] }) {
	const dict = useDictionary();
	const { ready, isWatched, toggle } = useWatched();
	const stillSeen = ready ? media.filter((m) => isWatched(m.id)) : media;

	if (stillSeen.length === 0)
		return <p className={styles.empty}>{dict.seen.empty}</p>;

	return (
		<MediaCardDisplayProvider showWatchlistPill={false}>
			<PersonalMediaGrid
				media={stillSeen}
				addedLabel={dict.media.sort.dateSeen}
				renderOverlay={(item) => (
					<Clickable
						className={styles.remove_button}
						data-reveal-on-hover
						aria-label={dict.seen.unmark(item.title)}
						onClick={() => toggle(item.id)}>
						×
					</Clickable>
				)}
			/>
		</MediaCardDisplayProvider>
	);
}
