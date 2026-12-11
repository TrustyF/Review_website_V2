"use client";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { OneRowMediaGrid } from "@/components/media/media-grids/one-row-media-grid/one-row-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { SpinButton } from "@/components/home/spin-button/spin-button";
import { useDictionary } from "@/lib/i18n/i18n-context";
import homeStyles from "@/components/home/home-section.module.sass";
import { ExplorePill } from "./explore-pill";
import { PICK_COUNT, PICK_ROWS } from "./explore-moods";
import { type ExploreState, STEPS } from "./explore-state";
import styles from "./explore-results.module.sass";

// The suggestions under the sentence, with "See all" below them.
export function ExploreResults({ state }: { state: ExploreState }) {
	const t = useDictionary().explore;
	const { matches, picks, allMatches, pickIds, showAll, setShowAll, spin } =
		state;
	const hasMore = matches.length > PICK_COUNT;
	// With nothing picked, "all" is the whole catalog, so only offer it once narrowed down.
	const canSeeAll = hasMore && STEPS.some((s) => state.choice[s] !== null);

	return (
		<section className={homeStyles.wrapper}>
			<HomeSectionHeader
				icon={Sparkles}
				title={t.picksTitle}
				hideSubtitle
				action={
					hasMore && !showAll && <SpinButton onSpin={spin} pending={false} />
				}
			/>
			{/* Posters only, like the home rows. */}
			<MediaCardDisplayProvider showTitle={false}>
				{/* Keyed by the picks, so each new draw fades in. */}
				<div key={`${pickIds.join("-")}-${showAll}`} className={styles.body}>
					{picks.length === 0 ? (
						<p className={styles.empty}>{t.noMatches}</p>
					) : showAll ? (
						<LazyMediaGrid items={allMatches} />
					) : (
						<OneRowMediaGrid items={picks} rows={PICK_ROWS} />
					)}
				</div>
			</MediaCardDisplayProvider>
			{/* "See all" expands in place: moods aren't a catalog filter, so there's no page to link to. */}
			{canSeeAll && (
				<div className={styles.more}>
					<ExplorePill
						icon={showAll ? ChevronUp : ChevronDown}
						label={showAll ? t.showFewer : t.seeAll}
						pressed={showAll}
						onClick={() => setShowAll((v) => !v)}
					/>
				</div>
			)}
		</section>
	);
}
