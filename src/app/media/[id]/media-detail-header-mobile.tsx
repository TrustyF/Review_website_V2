import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { MediaRecord } from "@/components/media/types";
import { posterRatioFor } from "@/components/media/poster-ratio";
import { MediaPoster } from "@/components/media/primitives/poster";
import { TrailerCard } from "@/components/media/trailer/trailer-card";
import { MediaTitle } from "@/components/media/primitives/title";
import {
	MediaOverview,
	MediaReviewDisplay,
} from "@/components/media/media-cards/media-card/review";
import { AddToListButtonSection } from "@/components/lists/add-to-list-button/add-to-list-button-section";
import { BackButton } from "@/components/ui/back-button/back-button";
import { AddToWatchlistButtonSection } from "@/components/watchlist/add-to-watchlist-button/add-to-watchlist-button-section";
import { WatchedButtonSection } from "@/components/watched/watched-button/watched-button-section";
import { SignedOutMediaActions } from "@/components/watchlist/add-to-watchlist-button/signed-out-media-actions";
import { MediaDirectorCredit } from "./credits-section";
import type { Session } from "next-auth";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import styles from "./media-detail-header-mobile.module.sass";
import pageStyles from "./media-detail.module.sass";

type Props = {
	media: MediaRecord;
	dict: Dictionary;
	session: Session | null;
	// Without it, rating/date sit under the title (as on desktop) instead of in a Review section.
	hasReviewText: boolean;
	overview: string | null;
	trailerKey: string | null | undefined;
	trailerTitle: string;
	runtimeLabel: string | null;
	isUpcoming: boolean;
};

// Mobile counterpart to page.tsx's desktop header, visibility swapped via CSS breakpoint
// (see .wrapper), like MediaCardShell/MediaCardShellMobile. No admin edit affordances
// (mobile edits are unsupported) — plain display components, not the *EditTrigger wrappers.
export function MediaDetailHeaderMobile({
	media,
	dict,
	session,
	hasReviewText,
	overview,
	trailerKey,
	trailerTitle,
	runtimeLabel,
	isUpcoming,
}: Props) {
	const quickFacts = [
		media.releaseDate != null ? media.releaseDate.getFullYear() : null,
		runtimeLabel,
	].filter((value) => value != null);

	return (
		<div className={styles.wrapper}>
			<div className={styles.poster_column}>
				<BackButton className={styles.back_button} />
				<div className={styles.poster}>
					<MediaPoster
						src={media.posterSrc}
						title={media.title}
						ratio={posterRatioFor(media.type)}
						fade={false}
					/>
					<Suspense fallback={null}>
						<AddToListButtonSection
							mediaId={media.id}
							className={styles.list_button_float}
						/>
					</Suspense>
				</div>
				<div className={styles.controls_bar}>
					{session?.user ? (
						<>
							<Suspense fallback={null}>
								<AddToWatchlistButtonSection
									mediaId={media.id}
									userId={session.user.id}
								/>
							</Suspense>
							<Suspense fallback={null}>
								<WatchedButtonSection
									mediaId={media.id}
									type={media.type}
									userId={session.user.id}
								/>
							</Suspense>
						</>
					) : (
						<SignedOutMediaActions mediaId={media.id} dict={dict} />
					)}
					{media.sourceUrl && (
						<a
							href={media.sourceUrl}
							target="_blank"
							rel="noopener noreferrer"
							className={styles.source_link_button}
							title={dict.mediaDetail.openOriginalSource}
							aria-label={dict.mediaDetail.openOriginalSource}>
							<ExternalLink size={16} />
						</a>
					)}
				</div>
				{quickFacts.length > 0 && (
					<div className={styles.quick_facts}>{quickFacts.join(" · ")}</div>
				)}
			</div>

			<div className={styles.header_info}>
				<div className={styles.title_row}>
					<div className={styles.title_group}>
						<MediaTitle
							title={media.title}
							titleFr={media.titleFr}
							className={styles.title}
						/>
						<Suspense fallback={null}>
							<MediaDirectorCredit
								mediaId={media.id}
								type={media.type}
								className={styles.title_director}
							/>
						</Suspense>
					</div>
				</div>
				{media.alternateTitle && (
					<div className={styles.alt_title}>{media.alternateTitle}</div>
				)}
				{!hasReviewText && (
					<MediaReviewDisplay
						review={media.review}
						watchedDate={media.watchedDate}
						type={media.type}
						releaseDate={media.releaseDate}
						isUpcoming={isUpcoming}
						ratingClassName={styles.review_rating}
						dateClassName={styles.review_date}
					/>
				)}
				{overview && (
					<MediaOverview
						overview={overview}
						bare
						textClassName={styles.overview}
					/>
				)}
			</div>

			{trailerKey && (
				<div className={styles.trailer}>
					<TrailerCard trailerKey={trailerKey} title={trailerTitle} wide />
				</div>
			)}

			{hasReviewText && (
				<div className={styles.review}>
					<h2 className={pageStyles.section_title}>
						{dict.mediaDetail.reviewHeading}
					</h2>
					<MediaReviewDisplay
						review={media.review}
						watchedDate={media.watchedDate}
						type={media.type}
						releaseDate={media.releaseDate}
						isUpcoming={isUpcoming}
						ratingClassName={styles.review_rating}
						dateClassName={styles.review_date}
						bodyClassName={styles.review_body}
					/>
				</div>
			)}
		</div>
	);
}
