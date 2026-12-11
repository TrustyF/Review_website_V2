"use client";
import { ChevronDown, ChevronUp } from "lucide-react";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { OneRowMediaGrid } from "@/components/media/media-grids/one-row-media-grid/one-row-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { SimilarScoreOverlay } from "@/components/media/similar-score/similar-score-overlay";
import type { MediaCardRecord } from "@/components/media/types";
import { SpinButton } from "@/components/home/spin-button/spin-button";
import { useDictionary } from "@/lib/i18n/i18n-context";
import homeStyles from "@/components/home/home-section.module.sass";
import { ExploreLikeTraits } from "./explore-like-traits";
import { ExplorePill } from "./explore-pill";
import { PICK_COUNT, PICK_ROWS } from "./explore-moods";
import { type ExploreState, STEPS } from "./explore-state";
import styles from "./explore-results.module.sass";

// The suggestions under the sentence, with "See all" below them.
export function ExploreResults({ state }: { state: ExploreState }) {
	const t = useDictionary().explore;
	const { picks, allMatches, liked, showAll, setShowAll, spin } = state;
	// Scores are only sent in dev.
	const scores = liked?.scores;
	const renderOverlay = scores
		? (item: MediaCardRecord) => <SimilarScoreOverlay score={scores[item.id]} />
		: undefined;
	const hasMore = allMatches.length > PICK_COUNT;
	// With nothing picked, "all" is the whole catalog, so only offer it once narrowed down.
	const canSeeAll =
		hasMore && (liked !== null || STEPS.some((s) => state.choice[s] !== null));

	return (
		<section className={homeStyles.wrapper}>
			{/* The sentence already introduces its own picks, so only a liked movie's get a title. */}
			{liked && <ExploreLikeTraits state={state} />}
			{/* A liked movie's suggestions are a fixed ranking, so there's nothing to spin. */}
			{hasMore && !showAll && !liked && (
				<div className={styles.spin_row}>
					<SpinButton onSpin={spin} pending={false} />
				</div>
			)}
			{/* Posters only, like the home rows. */}
			<MediaCardDisplayProvider showTitle={false}>
				{/* Keyed by the picks, so each new draw fades in. */}
				<div
					key={`${picks.map((m) => m.id).join("-")}-${showAll}`}
					className={`${styles.body} ${state.pendingLike ? homeStyles.pending : ""}`}>
					{picks.length === 0 ? (
						<p className={styles.empty}>{liked ? t.likeNone : t.noMatches}</p>
					) : showAll ? (
						<LazyMediaGrid items={allMatches} renderOverlay={renderOverlay} />
					) : (
						<OneRowMediaGrid
							items={picks}
							rows={PICK_ROWS}
							renderOverlay={renderOverlay}
						/>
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
