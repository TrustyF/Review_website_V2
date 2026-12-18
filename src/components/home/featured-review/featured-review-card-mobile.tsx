import { CSSProperties, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Link } from "@/components/ui/link";
import { MediaRecord } from "@/components/media/types";
import { MediaPoster } from "@/components/media/primitives/poster";
import { MediaReleaseDate } from "@/components/media/primitives/release-date";
import { StarIcon } from "@/components/media/icons/star-icon";
import { HeartIcon } from "@/components/media/icons/heart-icon";
import {
	ReviewBody,
	ReviewSpoilerProvider,
} from "@/components/media/media-cards/media-card/review-body";
import { eyebrowFor } from "./featured-review-shared";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import styles from "./featured-review-card-mobile.module.sass";

type Props = {
	media: MediaRecord & { review: NonNullable<MediaRecord["review"]> };
	direction: 1 | -1;
	exiting?: boolean;
	// True only for the very first card shown on page load — there's no prior state to visibly
	// transition from, and the RAF-gated fade-in was delaying this card's LCP banner for no benefit.
	skipEnterAnimation?: boolean;
};

// Mobile-width counterpart to FeaturedReviewCard — desktop's fixed 180px poster squeezes .info to nothing below ~450px, so this uses a smaller grid cell instead. Swapped in via CSS breakpoint, not matchMedia, since FeaturedReview already re-renders both on every transition.
export function FeaturedReviewCardMobile({
	media,
	direction,
	exiting = false,
	skipEnterAnimation = false,
}: Props) {
	const dict = useDictionary();
	const locale = useLocale();
	const [settled, setSettled] = useState(exiting || skipEnterAnimation);
	useEffect(() => {
		if (skipEnterAnimation) return;
		const frame = requestAnimationFrame(() => setSettled(!exiting));
		return () => cancelAnimationFrame(frame);
	}, [exiting, skipEnterAnimation]);

	// Re-measured on every resize, not just mount — a reflow (e.g. title wrapping) can flip whether the excerpt clips without a remount.
	const excerptRef = useRef<HTMLDivElement>(null);
	const [isOverflowing, setIsOverflowing] = useState(false);
	useEffect(() => {
		const el = excerptRef.current;
		if (!el) return;
		const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight);
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		// An image loading past the fixed height grows scrollHeight without resizing el. load doesn't bubble, so capture.
		el.addEventListener("load", measure, true);
		return () => {
			observer.disconnect();
			el.removeEventListener("load", measure, true);
		};
	}, []);

	const review = media.review;
	const eyebrow = eyebrowFor(review, dict);
	const EyebrowIcon = eyebrow.icon;
	// Falls back to English when untranslated, like MediaReviewBody/MediaTitle.
	const title = locale === "fr" ? (media.titleFr ?? media.title) : media.title;
	const body = locale === "fr" ? (review.bodyFr ?? review.body) : review.body;

	const offset = exiting ? 0 : direction * 2;

	return (
		<Link
			href={`/media/${media.id}`}
			className={`${styles.card_link} ${settled ? styles.settled : ""} ${exiting ? styles.exiting : ""}`}
			style={{ "--enter-offset": `${offset}rem` } as CSSProperties}
			aria-hidden={exiting || undefined}
			tabIndex={exiting ? -1 : undefined}>
			{media.bannerSrc && (
				<div className={styles.banner}>
					<Image
						src={media.bannerSrcMobile ?? media.bannerSrc}
						alt=""
						fill
						sizes="100vw"
						className={styles.banner_image}
						style={{ "--focus-y": media.bannerFocusY } as CSSProperties}
						fetchPriority="high"
					/>
					<div className={styles.banner_backdrop} />
				</div>
			)}
			<div
				className={`${styles.content_clip} ${media.bannerSrc ? styles.content_overlap : ""}`}>
				<div className={styles.content}>
					<div className={styles.poster}>
						<MediaPoster
							src={media.posterSrc}
							title={media.title}
							// Fixed regardless of media type, same reasoning as the desktop card.
							ratio="2/3"
							fade={false}
						/>
					</div>
					<div className={styles.top}>
						<div className={styles.eyebrow}>
							{EyebrowIcon && (
								<EyebrowIcon
									size={13}
									fill="currentColor"
									strokeWidth={0}
									absoluteStrokeWidth
								/>
							)}
							{eyebrow.label}
						</div>
						<h1 className={styles.title}>{title}</h1>
						<div className={styles.meta_row}>
							<MediaReleaseDate date={media.releaseDate} />
							{review.rating != null && (
								<div className={styles.rating}>
									{review.rating}
									<StarIcon size={13} />
									{review.liked && (
										<HeartIcon size={14} title={dict.mediaDetail.facts.liked} />
									)}
								</div>
							)}
						</div>
					</div>
					<div className={styles.excerpt} ref={excerptRef}>
						<ReviewSpoilerProvider>
							<ReviewBody
								text={body!}
								paragraphClassName={styles.excerpt_line}
								spoilersInteractive={false}
								linksAsText
								imageClassName={styles.excerpt_image}
							/>
						</ReviewSpoilerProvider>
					</div>
					{/* Always mounted so its grid row reserves consistent height; visibility: hidden hides it without collapsing the row, preventing the picker strip below from shifting. */}
					<span
						className={`${styles.read_more} ${!isOverflowing ? styles.read_more_hidden : ""}`}
						aria-hidden={!isOverflowing || undefined}>
						{dict.home.readFullReview}
						<InlineChevron />
					</span>
				</div>
			</div>
		</Link>
	);
}
