"use client";
import { createContext, ReactNode, useContext } from "react";
import type { MediaKind } from "@/lib/media-kind";
import type { PublicReview } from "@/components/media/types";
import { StarIcon } from "@/components/media/icons/star-icon";
import { watchedOnLabel } from "@/components/media/media-verb-labels";
import {
	ReviewBody,
	ReviewSpoilerProvider,
} from "@/components/media/media-cards/media-card/review-body";
import { CollapsibleOverviewText } from "@/components/media/media-cards/media-card/collapsible-overview-text";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import { listDateFormatterFor } from "@/lib/format-list-date";
import styles from "./review.module.sass";

type Props = {
	review: PublicReview | null | undefined;
	// Not a Review column — derived from the "watched" MediaChangeLog milestone, the single source of truth for this date.
	watchedDate?: Date | null | undefined;
	type: MediaKind;
};

// Extra classes a caller can add on top of each piece's own default styling —
// e.g. the mobile detail header sizing text down without touching the shared
// review.module.sass defaults every other caller (media cards, etc.) relies on.
type ClassNameOverrides = {
	ratingClassName?: string | undefined;
	dateClassName?: string | undefined;
	bodyClassName?: string | undefined;
};

// The rating + "Watched on" pair, split out (no wrapper) so MediaCardShellMobile can place it separately from MediaReviewBody's full-width row.
// Client Component so review-body-edit-trigger.tsx (admin, "use client") can still import it directly.
export function MediaReviewMeta({
	review,
	watchedDate,
	type,
	ratingClassName,
	dateClassName,
}: Props & Pick<ClassNameOverrides, "ratingClassName" | "dateClassName">) {
	const dict = useDictionary();
	const locale = useLocale();
	if (!review) return null;

	return (
		<>
			<div className={styles.rating}>
				<div className={`${styles.rating_number} ${ratingClassName ?? ""}`}>
					{review.rating}
				</div>
				<StarIcon />
			</div>

			{/* "Reviewed on" isn't shown here — it's changelog-only, not duplicated on the card. */}
			{watchedDate && (
				<div className={`${styles.review_date} ${dateClassName ?? ""}`}>
					{watchedOnLabel(type, dict)}{" "}
					{listDateFormatterFor(locale).format(watchedDate)}
				</div>
			)}
		</>
	);
}

// Shown just above the overview when it stands in for a missing body (the detail page's trailer).
const OverviewLeadContext = createContext<ReactNode>(null);

export function OverviewLeadProvider({
	lead,
	children,
}: {
	lead: ReactNode;
	children: ReactNode;
}) {
	return <OverviewLeadContext value={lead}>{children}</OverviewLeadContext>;
}

// The review text with its own .body styling, so it still looks right wherever placed (not just inside MediaReview's own wrapper).
// Shows `overview` in the body's place when there's no body text.
export function MediaReviewBody({
	review,
	overview,
	bodyClassName,
}: {
	review: PublicReview | null | undefined;
	overview?: string | null | undefined;
} & Pick<ClassNameOverrides, "bodyClassName">) {
	const locale = useLocale();
	const lead = useContext(OverviewLeadContext);
	// Falls back to English silently when no French translation has been
	// written yet — see Review.bodyFr in rating.prisma.
	const text =
		locale === "fr" ? (review?.bodyFr ?? review?.body) : review?.body;
	if (!text) {
		if (!overview) return null;
		return (
			<>
				{lead && <div className={styles.overview_lead}>{lead}</div>}
				<MediaOverview overview={overview} inReview />
			</>
		);
	}

	// One provider per review so a revealed spoiler doesn't bleed into another review's card.
	return (
		<div className={`${styles.body} ${bodyClassName ?? ""}`}>
			<ReviewSpoilerProvider>
				<ReviewBody
					text={text}
					paragraphClassName={styles.body_line}
					spoilerNotice
					expandableImages
				/>
			</ReviewSpoilerProvider>
		</div>
	);
}

// Labeled, muted, bordered overview so it can't be mistaken for review text.
// `inReview` when standing in for a missing review body; `compact` (mobile) drops the label and collapses.
export function MediaOverview({
	overview,
	inReview = false,
	compact = false,
	className,
}: {
	overview: string;
	inReview?: boolean;
	compact?: boolean;
	className?: string | undefined;
}) {
	const dict = useDictionary();
	return (
		<div
			className={`${styles.overview} ${inReview ? styles.overview_in_review : ""} ${className ?? ""}`}>
			{!compact && (
				<div className={styles.overview_label}>
					{dict.mediaDetail.overviewLabel}
				</div>
			)}
			{compact ? (
				<CollapsibleOverviewText text={overview} />
			) : (
				<p className={styles.overview_text}>{overview}</p>
			)}
		</div>
	);
}

export function MediaReview({
	review,
	watchedDate,
	type,
	overview,
	ratingClassName,
	dateClassName,
	bodyClassName,
}: Props & { overview?: string | null | undefined } & ClassNameOverrides) {
	if (!review) return null;

	return (
		<div className={styles.wrapper}>
			<MediaReviewMeta
				review={review}
				watchedDate={watchedDate}
				type={type}
				ratingClassName={ratingClassName}
				dateClassName={dateClassName}
			/>
			<MediaReviewBody
				review={review}
				overview={overview}
				bodyClassName={bodyClassName}
			/>
		</div>
	);
}

// A confirmed future date, or an announced title with no date yet — see
// isUpcomingRelease in app/media/[id]/page.tsx for the actual rule.
function UpcomingReviewPlaceholder({
	date,
}: {
	date: Date | null | undefined;
}) {
	const dict = useDictionary();
	const locale = useLocale();
	return (
		<div className={styles.upcoming}>
			{date
				? dict.mediaDetail.releasing(
						new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
							year: "numeric",
							month: "short",
							day: "numeric",
						}).format(date),
					)
				: dict.mediaDetail.notYetReleased}
		</div>
	);
}

// Read-only review (ReviewBodyEditTrigger's non-admin fallback, and the mobile header).
// Media without review text shows the overview where the body would be.
export function MediaReviewDisplay({
	review,
	watchedDate,
	type,
	releaseDate,
	isUpcoming,
	overview,
	ratingClassName,
	dateClassName,
	bodyClassName,
}: Props & {
	releaseDate: Date | null | undefined;
	isUpcoming: boolean;
	overview?: string | null | undefined;
} & ClassNameOverrides) {
	if (!review) {
		if (!isUpcoming && !overview) return null;
		return (
			<div className={styles.wrapper}>
				{isUpcoming && <UpcomingReviewPlaceholder date={releaseDate} />}
				<MediaReviewBody
					review={null}
					overview={overview}
					bodyClassName={bodyClassName}
				/>
			</div>
		);
	}
	return (
		<MediaReview
			review={review}
			watchedDate={watchedDate}
			type={type}
			overview={overview}
			ratingClassName={ratingClassName}
			dateClassName={dateClassName}
			bodyClassName={bodyClassName}
		/>
	);
}
