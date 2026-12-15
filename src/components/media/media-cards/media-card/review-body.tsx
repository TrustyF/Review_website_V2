"use client";
import {
	createContext,
	type CSSProperties,
	Fragment,
	type KeyboardEvent as ReactKeyboardEvent,
	type MouseEvent as ReactMouseEvent,
	ReactNode,
	useCallback,
	useContext,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import {
	parseImageSize,
	REVIEW_MARKUP_REGEX,
} from "@/components/media/media-cards/media-card/review-body-syntax";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { useShowSpoilers } from "@/lib/spoilers/show-spoilers-context";
import { EyeOff } from "lucide-react";
import { ReviewImageLightbox } from "./review-image-lightbox";
import styles from "./review.module.sass";

// http(s) only, or a same-site relative path — never a scheme like
// javascript: that could execute on click.
function isSafeUrl(url: string): boolean {
	if (url.startsWith("/")) return true;
	try {
		const parsed = new URL(url);
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}

// Shared "has any spoiler been clicked" flag, scoped per-review so revealing one review's spoilers doesn't touch another's.
const SpoilerRevealContext = createContext<{
	revealed: boolean;
	reveal: () => void;
}>({ revealed: false, reveal: () => {} });

// Wrap a whole review body in this once — every SpoilerText inside shares the one flag it provides.
export function ReviewSpoilerProvider({ children }: { children: ReactNode }) {
	const [revealed, setRevealed] = useState(false);
	return (
		<SpoilerRevealContext.Provider
			value={{ revealed, reveal: () => setRevealed(true) }}>
			{children}
		</SpoilerRevealContext.Provider>
	);
}

// Explains the redaction bars, which readers didn't recognize as clickable. Fallback for when the
// in-bar overlay (see SpoilerText) has no line wide enough; sits above the first spoiler's paragraph.
function SpoilerNotice() {
	const { revealed, reveal } = useContext(SpoilerRevealContext);
	const dict = useDictionary();
	const alwaysShow = useShowSpoilers();
	if (revealed || alwaysShow) return null;
	return (
		<div className={styles.spoiler_notice}>
			<EyeOff size={14} aria-hidden="true" />
			<span>{dict.media.spoilerNotice}</span>
			<Clickable className={styles.spoiler_notice_reveal} onClick={reveal}>
				{dict.media.spoilerRevealAll}
			</Clickable>
		</div>
	);
}

// Click/Enter/Space reveals every spoiler in the review. interactive=false (inside a navigating <Link>, e.g. featured-review.tsx) drops handlers so clicks reach the link.
// onNoticeFit (first spoiler only): notice box centered over the bar, no shift on reveal; false = bar too narrow, ReviewBody falls back.
function SpoilerText({
	children,
	interactive = true,
	onNoticeFit,
}: {
	children: string;
	interactive?: boolean;
	onNoticeFit?: ((fits: boolean) => void) | undefined;
}) {
	const { revealed, reveal } = useContext(SpoilerRevealContext);
	const dict = useDictionary();
	// The "never hide spoilers" account setting shows them as plain text, even where they aren't clickable.
	const alwaysShow = useShowSpoilers();
	const clickable = interactive && !alwaysShow;
	const isRevealed = alwaysShow || (interactive && revealed);
	const showOverlay = onNoticeFit !== undefined && clickable && !revealed;

	const textRef = useRef<HTMLSpanElement>(null);
	const overlayRef = useRef<HTMLSpanElement>(null);
	const [placement, setPlacement] = useState<CSSProperties | null>(null);

	useLayoutEffect(() => {
		const text = textRef.current;
		const overlay = overlayRef.current;
		if (!showOverlay || !text || !overlay) return;
		// Centers the box on the area-weighted centroid of the spoiler's line rects, clamped inside their bounding
		// block, against offsetParent (the paragraph). Too narrow a block (a short one-liner) falls back instead.
		const measure = () => {
			const parent = overlay.offsetParent;
			if (!parent) return;
			const lines = Array.from(text.getClientRects()).filter(
				(rect) => rect.width > 0,
			);
			const left = Math.min(...lines.map((rect) => rect.left));
			const right = Math.max(...lines.map((rect) => rect.right));
			const halfWidth = overlay.offsetWidth / 2;
			if (!lines.length || right - left < halfWidth * 2) {
				setPlacement(null);
				onNoticeFit(false);
				return;
			}
			let area = 0;
			let sumX = 0;
			let sumY = 0;
			for (const rect of lines) {
				const a = rect.width * rect.height;
				area += a;
				sumX += a * (rect.left + rect.width / 2);
				sumY += a * (rect.top + rect.height / 2);
			}
			const top = lines[0]!.top;
			const bottom = Math.max(...lines.map((rect) => rect.bottom));
			const halfHeight = overlay.offsetHeight / 2;
			const centerX = Math.min(
				Math.max(sumX / area, left + halfWidth),
				right - halfWidth,
			);
			// A single line is shorter than the box, so only clamp vertically when the block has room.
			const centerY =
				bottom - top >= halfHeight * 2
					? Math.min(
							Math.max(sumY / area, top + halfHeight),
							bottom - halfHeight,
						)
					: sumY / area;
			const box = parent.getBoundingClientRect();
			setPlacement({
				left: centerX - box.left - parent.clientLeft,
				top: centerY - box.top - parent.clientTop,
			});
			onNoticeFit(true);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(overlay.offsetParent ?? text);
		return () => observer.disconnect();
	}, [showOverlay, onNoticeFit, children]);

	return (
		<span
			className={`${styles.spoiler} ${isRevealed ? styles.spoiler_revealed : ""}`}
			role={clickable ? "button" : undefined}
			tabIndex={clickable ? 0 : undefined}
			aria-label={
				clickable && !isRevealed ? dict.media.spoilerLabel : undefined
			}
			onClick={clickable && !isRevealed ? reveal : undefined}
			onKeyDown={
				clickable
					? (e: ReactKeyboardEvent) => {
							if (isRevealed || (e.key !== "Enter" && e.key !== " ")) return;
							e.preventDefault();
							reveal();
						}
					: undefined
			}>
			<span ref={textRef} className={styles.spoiler_text}>
				{children}
			</span>
			{/* A DOM child of the spoiler, so clicking it bubbles to the spoiler's reveal. */}
			{showOverlay && (
				<span
					ref={overlayRef}
					className={styles.spoiler_overlay}
					style={placement ?? undefined}
					data-placed={placement ? "" : undefined}
					aria-hidden="true">
					<EyeOff size={13} />
					{dict.media.spoilerOverlay}
				</span>
			)}
		</span>
	);
}

// A paragraph's worth of inline content, split apart only on \n\n; a spoiler never forces its own paragraph break even if its captured text contains \n\n.
// Images and spacers split the paragraph they sit in; successive images share a row unless a blank line separates them.
type ReviewImage = {
	url: string;
	alt: string;
	size: ReturnType<typeof parseImageSize>;
	caption: string | undefined;
};
type ReviewBodyBlock =
	| {
			kind: "paragraph";
			key: number;
			nodes: ReactNode[];
			hasSpoiler: boolean;
			isCaption: boolean;
	  }
	| { kind: "images"; key: number; images: ReviewImage[] }
	| { kind: "spacer"; key: number; height: string | undefined };

function isBlank(node: ReactNode): boolean {
	return typeof node === "string" && node.trim() === "";
}

// Parses ||spoiler||, ![alt](url), [text](url), [spacer] and "-# " captions over the entire input in one pass (rather than per-paragraph) so a spoiler can span a paragraph break.
function splitReviewBody(
	text: string,
	spoilersInteractive: boolean,
	showImages: boolean,
	linksAsText: boolean,
	onNoticeFit: ((fits: boolean) => void) | undefined,
): ReviewBodyBlock[] {
	const blocks: ReviewBodyBlock[] = [];
	let currentNodes: ReactNode[] = [];
	let currentHasSpoiler = false;
	let currentIsCaption = false;
	let blockKey = 0;
	let inlineKey = 0;
	// End of the last image's markup, to tell a row (same/adjacent line) from a column (blank line between).
	let lastImageEnd = 0;

	// A whitespace-only paragraph is dropped; blank lines between images are read via lastImageEnd instead.
	function flushParagraph() {
		if (!currentNodes.every(isBlank)) {
			blocks.push({
				kind: "paragraph",
				key: blockKey++,
				nodes: currentNodes,
				hasSpoiler: currentHasSpoiler,
				isCaption: currentIsCaption,
			});
		}
		currentNodes = [];
		currentHasSpoiler = false;
		currentIsCaption = false;
	}

	function pushPlainText(raw: string) {
		const pieces = raw.split("\n\n");
		pieces.forEach((piece, i) => {
			if (i > 0) flushParagraph();
			if (piece) currentNodes.push(piece);
		});
	}

	let lastIndex = 0;
	for (const match of text.matchAll(REVIEW_MARKUP_REGEX)) {
		const index = match.index ?? 0;
		if (index > lastIndex) pushPlainText(text.slice(lastIndex, index));

		if (match[1] !== undefined) {
			const isFirstSpoiler =
				!blocks.some(
					(block) => block.kind === "paragraph" && block.hasSpoiler,
				) && !currentHasSpoiler;
			currentHasSpoiler = true;
			currentNodes.push(
				<SpoilerText
					key={inlineKey++}
					interactive={spoilersInteractive}
					onNoticeFit={isFirstSpoiler ? onNoticeFit : undefined}>
					{match[1]}
				</SpoilerText>,
			);
		} else if (match[3] !== undefined) {
			const url = match[3];
			if (!isSafeUrl(url)) {
				currentNodes.push(match[0]);
			} else if (showImages) {
				flushParagraph();
				const image = {
					url,
					alt: match[2]!,
					size: parseImageSize(match[4]),
					caption: match[5]?.trim() || undefined,
				};
				const last = blocks.at(-1);
				const sameRow = !/\n[ \t]*\n/.test(text.slice(lastImageEnd, index));
				if (last?.kind === "images" && sameRow) last.images.push(image);
				else blocks.push({ kind: "images", key: blockKey++, images: [image] });
				lastImageEnd = index + match[0].length;
			}
		} else if (match[8] !== undefined) {
			// Layout only, so dropped along with images where those are hidden.
			if (showImages) {
				flushParagraph();
				blocks.push({
					kind: "spacer",
					key: blockKey++,
					height: match[9] && `${match[9]}px`,
				});
			}
		} else if (match[10] !== undefined) {
			// Starts its own block, which runs to the next blank line like any paragraph.
			flushParagraph();
			currentIsCaption = true;
		} else {
			const linkText = match[6]!;
			const url = match[7]!;
			if (linksAsText) {
				currentNodes.push(linkText);
			} else if (isSafeUrl(url)) {
				const external = !url.startsWith("/");
				currentNodes.push(
					<a
						key={inlineKey++}
						href={url}
						className={styles.link}
						{...(external
							? { target: "_blank", rel: "noopener noreferrer" }
							: {})}>
						{linkText}
					</a>,
				);
			} else {
				// Unsafe scheme (e.g. javascript:) — render as plain text instead.
				currentNodes.push(match[0]);
			}
		}
		lastIndex = index + match[0].length;
	}
	if (lastIndex < text.length) pushPlainText(text.slice(lastIndex));
	flushParagraph();

	return blocks;
}

type ReviewBodyProps = {
	text: string;
	// Applied to each paragraph's <p>; never reaches a spoiler directly since those render inline.
	paragraphClassName?: string | undefined;
	// Passed through to every spoiler — see SpoilerText's interactive param.
	spoilersInteractive?: boolean | undefined;
	// false for clamped excerpts, where an image would eat the whole preview.
	showImages?: boolean | undefined;
	// Inside a navigating <Link>: [text](url) renders as plain text, since <a> can't nest in <a>.
	linksAsText?: boolean | undefined;
	// Replaces the default image styling, e.g. to cap height inside a clamped excerpt.
	imageClassName?: string | undefined;
	// Explains the first spoiler: in-bar overlay, else SpoilerNotice above its paragraph. Needs a ReviewSpoilerProvider.
	spoilerNotice?: boolean | undefined;
	// Click an image to open it full-screen. Off inside links and clamped excerpts.
	expandableImages?: boolean | undefined;
};

// Renders a review body as paragraphs with spoilers/links inline in their original position.
export function ReviewBody({
	text,
	paragraphClassName,
	spoilersInteractive = true,
	showImages = true,
	linksAsText = false,
	imageClassName,
	spoilerNotice = false,
	expandableImages = false,
}: ReviewBodyProps) {
	const [expanded, setExpanded] = useState<ReviewImage | null>(null);
	const triggerRef = useRef<HTMLElement | null>(null);
	const closeLightbox = useCallback(() => {
		setExpanded(null);
		triggerRef.current?.focus({ preventScroll: true });
	}, []);
	// null until measured; only false (no bar line wide enough) shows the above-paragraph notice.
	const [overlayFits, setOverlayFits] = useState<boolean | null>(null);
	const blocks = splitReviewBody(
		text,
		spoilersInteractive,
		showImages,
		linksAsText,
		spoilerNotice ? setOverlayFits : undefined,
	);
	const noticeBlockKey =
		spoilerNotice && overlayFits === false
			? blocks.find((block) => block.kind === "paragraph" && block.hasSpoiler)
					?.key
			: undefined;
	const renderImage = (image: ReviewImage, key: number) => {
		const { url, alt, size, caption } = image;
		const open = (target: HTMLElement) => {
			triggerRef.current = target;
			setExpanded(image);
		};
		// Captioned: the figure takes the width so a % still resolves against the body, the img fills it.
		const imgStyle = caption
			? { height: size.height, ...(size.width ? { width: "100%" } : {}) }
			: size;
		const img = (
			// Plain <img>, not next/image: the host is an arbitrary pasted URL with unknown dimensions.
			// eslint-disable-next-line @next/next/no-img-element
			<img
				key={key}
				src={url}
				alt={alt}
				className={`${imageClassName ?? styles.image} ${expandableImages ? styles.image_expandable : ""}`}
				style={imgStyle}
				loading="lazy"
				{...(expandableImages && {
					role: "button",
					tabIndex: 0,
					"aria-haspopup": "dialog" as const,
					onClick: (e: ReactMouseEvent<HTMLImageElement>) =>
						open(e.currentTarget),
					onKeyDown: (e: ReactKeyboardEvent<HTMLImageElement>) => {
						if (e.key !== "Enter" && e.key !== " ") return;
						e.preventDefault();
						open(e.currentTarget);
					},
				})}
			/>
		);
		if (!caption) return img;
		return (
			<figure
				key={key}
				className={styles.figure}
				style={size.width ? { width: size.width } : undefined}>
				{img}
				<figcaption className={styles.caption}>{caption}</figcaption>
			</figure>
		);
	};
	return (
		<>
			{blocks.map((block) =>
				block.kind === "spacer" ? (
					<div
						key={block.key}
						className={styles.spacer}
						style={block.height ? { height: block.height } : undefined}
						aria-hidden="true"
					/>
				) : block.kind === "images" ? (
					block.images.length === 1 ? (
						renderImage(block.images[0]!, block.key)
					) : (
						<div key={block.key} className={styles.image_row}>
							{block.images.map((image, i) => renderImage(image, i))}
						</div>
					)
				) : (
					<Fragment key={block.key}>
						{block.key === noticeBlockKey && <SpoilerNotice />}
						<p
							className={
								block.isCaption ? styles.text_caption : paragraphClassName
							}>
							{block.nodes}
						</p>
					</Fragment>
				),
			)}
			{expanded && (
				<ReviewImageLightbox
					url={expanded.url}
					alt={expanded.alt}
					onClose={closeLightbox}
				/>
			)}
		</>
	);
}
