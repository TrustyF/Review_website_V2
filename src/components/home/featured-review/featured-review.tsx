"use client";
import { CSSProperties, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Link } from "@/components/ui/link";
import { Settings } from "lucide-react";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { MediaRecord } from "@/components/media/types";
import { MediaPoster } from "@/components/media/primitives/poster";
import { MediaReleaseDate } from "@/components/media/primitives/release-date";
import { StarIcon } from "@/components/media/icons/star-icon";
import { HeartIcon } from "@/components/media/icons/heart-icon";
import {
	ReviewBody,
	ReviewSpoilerProvider,
} from "@/components/media/media-cards/media-card/review-body";
import { useIsAdmin } from "@/lib/use-is-admin";
import { useIsMobileViewport } from "@/lib/use-is-mobile-viewport";
import { useFeaturedManagerStore } from "@/components/home/featured-review/featured-manager/featured-manager-store";
import { FeaturedReviewCardMobile } from "./featured-review-card-mobile";
import { FeaturedReviewPicker } from "./featured-review-picker";
import { eyebrowFor } from "./featured-review-shared";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import styles from "./featured-review.module.sass";
import { Clickable } from "@/components/ui/clickable";

// Must match $card-transition-duration (outgoing fade-out, not the faster $card-enter-opacity-duration) — JS can't read a sass variable at runtime.
const CARD_TRANSITION_MS = 350;

// How long each review stays on screen before auto-advancing; also reused as the idle delay before auto-advance resumes after picker interaction.
const AUTO_ADVANCE_MS = 15000;

type Props = {
	// Sorted newest review first (see getFeaturedReviewItems).
	items: MediaRecord[];
};

// The homepage's hero, plus a filmstrip of other recent reviews below it — clicking one swaps it into the hero instead of linking away. Not a MediaCardShell variant: this wants a full-width banner backdrop and a body teaser, which the grid-oriented cards don't do.
export function FeaturedReview({ items }: Props) {
	const sessionIsAdmin = useIsAdmin();
	const isMobileViewport = useIsMobileViewport();
	// Mobile admin edits are intentionally unsupported (same rule as nav-admin-links.tsx).
	const isAdmin = sessionIsAdmin && !isMobileViewport;
	const openFeaturedManager = useFeaturedManagerStore((s) => s.open);
	const [index, setIndex] = useState(0);
	// Which way the picker selection last moved, so the next card slides in from the right side.
	const [direction, setDirection] = useState<1 | -1>(1);
	// The card being replaced, kept mounted to play its exit transition instead of popping off. Cleared once the exit duration elapses (see timeout effect below).
	const [outgoing, setOutgoing] = useState<
		(MediaRecord & { review: NonNullable<MediaRecord["review"]> }) | null
	>(null);
	// True while steering via the picker — auto-advance pauses on interaction and resumes after AUTO_ADVANCE_MS of no further interaction.
	const [paused, setPaused] = useState(false);
	// Flips once, permanently, on the first ever swap — lets the very first card skip its enter
	// animation (see FeaturedReviewCard's skipEnterAnimation) without re-triggering on later visits back to index 0.
	const [hasTransitioned, setHasTransitioned] = useState(false);
	// Bumped on every picker interaction, including a re-click on the active item where index alone wouldn't change — keys the resume-timer effect below.
	const [interactionTick, setInteractionTick] = useState(0);

	useEffect(() => {
		if (!outgoing) return;
		const timeout = setTimeout(() => setOutgoing(null), CARD_TRANSITION_MS);
		return () => clearTimeout(timeout);
	}, [outgoing]);

	// Guards against a media row reaching this without a reviewed body — shouldn't happen given the page query, but keeps this safe for future callers.
	const reviewed = items.filter(
		(m): m is MediaRecord & { review: NonNullable<MediaRecord["review"]> } =>
			!!m.review?.body,
	);

	// Kept current via their own effect (refs can't be written during render) — the interval below reads these at fire time instead of closing over stale values.
	const indexRef = useRef(index);
	const reviewedRef = useRef(reviewed);
	useEffect(() => {
		indexRef.current = index;
		reviewedRef.current = reviewed;
	});

	useEffect(() => {
		if (paused || reviewedRef.current.length <= 1) return;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const interval = setInterval(() => {
			const list = reviewedRef.current;
			const currentIndex = indexRef.current;
			const nextIndex = (currentIndex + 1) % list.length;
			setHasTransitioned(true);
			setDirection(1);
			setOutgoing(list[currentIndex]!);
			setIndex(nextIndex);
		}, AUTO_ADVANCE_MS);
		return () => clearInterval(interval);
	}, [paused]);

	// Un-pauses AUTO_ADVANCE_MS after the most recent picker interaction, re-armed on every select() call so active browsing never gets interrupted.
	useEffect(() => {
		if (!paused) return;
		const timeout = setTimeout(() => setPaused(false), AUTO_ADVANCE_MS);
		return () => clearTimeout(timeout);
	}, [paused, interactionTick]);

	if (reviewed.length === 0) return null;

	const media = reviewed[index]!;

	function select(nextIndex: number) {
		setPaused(true);
		setInteractionTick((t) => t + 1);
		if (nextIndex === index) return;
		setHasTransitioned(true);
		setDirection(nextIndex > index ? 1 : -1);
		setOutgoing(media);
		setIndex(nextIndex);
	}

	return (
		<div className={styles.wrapper}>
			{/* Stacked via .card_stack's grid-area trick so outgoing/incoming crossfade in place. The outgoing card keeps the same key (plain outgoing.id) so React updates it in place (exiting flips to true) instead of remounting — a remount would reset its MediaPoster's loaded state and flash it invisible. */}
			<div className={styles.card_stack}>
				{outgoing && (
					<FeaturedReviewCard
						key={outgoing.id}
						media={outgoing}
						direction={direction}
						exiting
					/>
				)}
				<FeaturedReviewCard
					key={media.id}
					media={media}
					direction={direction}
					skipEnterAnimation={!hasTransitioned}
				/>
				{/* Swapped in for the cards above via CSS below $mobile-breakpoint. Same outgoing/incoming pair and keys, so crossfade/settle timing matches the desktop pair. */}
				{outgoing && (
					<FeaturedReviewCardMobile
						key={`${outgoing.id}-mobile`}
						media={outgoing}
						direction={direction}
						exiting
					/>
				)}
				<FeaturedReviewCardMobile
					key={`${media.id}-mobile`}
					media={media}
					skipEnterAnimation={!hasTransitioned}
					direction={direction}
				/>
			</div>

			{/* Manages the global featured set, not the item currently in the hero — a sibling of .card_stack, not inside the card's own <Link>, so it never fights that navigation. */}
			{isAdmin && (
				<Clickable
					className={styles.manage_featured_button}
					aria-label="Manage featured reviews"
					onClick={openFeaturedManager}>
					<Settings size={16} />
				</Clickable>
			)}

			{/* Auto-advance pauses on interaction, so the countdown ring here only shows while it's actually running. */}
			<FeaturedReviewPicker
				items={reviewed}
				activeIndex={index}
				paused={paused}
				autoAdvanceMs={AUTO_ADVANCE_MS}
				onSelect={select}
			/>
		</div>
	);
}

type CardProps = {
	media: MediaRecord & { review: NonNullable<MediaRecord["review"]> };
	direction: 1 | -1;
	exiting?: boolean;
	// True only for the very first card shown on page load — see FeaturedReviewCardMobile's own
	// comment on this prop.
	skipEnterAnimation?: boolean;
};

function FeaturedReviewCard({
	media,
	direction,
	exiting = false,
	skipEnterAnimation = false,
}: CardProps) {
	const dict = useDictionary();
	const locale = useLocale();
	// Entering cards start offset/transparent, flip to .settled a frame after mount. Exiting cards run this backwards (start settled, then flip off) to play the fade-and-slide-out. requestAnimationFrame ensures a real paint happens between the two states, or the transition gets coalesced away.
	const [settled, setSettled] = useState(exiting || skipEnterAnimation);
	useEffect(() => {
		if (skipEnterAnimation) return;
		const frame = requestAnimationFrame(() => setSettled(!exiting));
		return () => cancelAnimationFrame(frame);
	}, [exiting, skipEnterAnimation]);

	// "Read full review" only shows when .excerpt actually clips — measured via ResizeObserver since there's no way to know that without rendering it.
	const excerptRef = useRef<HTMLDivElement>(null);
	const [isOverflowing, setIsOverflowing] = useState(false);
	useEffect(() => {
		const el = excerptRef.current;
		if (!el) return;
		const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight);
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		// An image loading past max-height grows scrollHeight without resizing el. load doesn't bubble, so capture.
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

	// Only the incoming card slides; outgoing just fades in place, so they don't read as sliding past each other.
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
					<div className={styles.banner_frame}>
						<Image
							src={media.bannerSrc}
							alt=""
							fill
							sizes="(max-width: 950px) 100vw, 1045px"
							className={styles.banner_image}
							style={{ "--focus-y": media.bannerFocusY } as CSSProperties}
							// fetchPriority (not preload/priority) is what actually sets fetchpriority=high on the
							// request — the initial hero is the page's LCP candidate, a swapped-in card wants it too.
							fetchPriority="high"
						/>
					</div>
					<div className={styles.banner_backdrop} />
				</div>
			)}
			<div
				className={`${styles.content} ${media.bannerSrc ? styles.content_overlap : ""}`}>
				<div className={styles.poster}>
					<MediaPoster
						src={media.posterSrc}
						title={media.title}
						// Fixed regardless of media type (unlike the grid cards) — the poster's width is fixed here too, so a varying ratio would change the card's height and shove the picker below it as items rotate.
						ratio="2/3"
						// Single poster, not a grid batch — no fade needed.
						fade={false}
					/>
				</div>
				<div className={styles.info}>
					<div className={styles.eyebrow}>
						{EyebrowIcon && (
							<EyebrowIcon
								size={14}
								fill="currentColor"
								// absoluteStrokeWidth keeps stroke weight exact regardless of size, avoiding the blur a non-integer size/24 scale caused for the navbar's icons.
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
								<StarIcon size={14} />
								{review.liked && (
									<HeartIcon size={15} title={dict.mediaDetail.facts.liked} />
								)}
							</div>
						)}
					</div>
					<div className={styles.excerpt} ref={excerptRef}>
						<ReviewSpoilerProvider>
							<ReviewBody
								text={body!}
								paragraphClassName={styles.excerpt_line}
								// The whole card is already a Link — a spoiler's click-to-reveal would fight that navigation, so clicks fall through untouched.
								spoilersInteractive={false}
								linksAsText
								imageClassName={styles.excerpt_image}
							/>
						</ReviewSpoilerProvider>
					</div>
					{isOverflowing && (
						<span className={styles.read_more}>
							{dict.home.readFullReview}
							<InlineChevron />
						</span>
					)}
				</div>
			</div>
		</Link>
	);
}
