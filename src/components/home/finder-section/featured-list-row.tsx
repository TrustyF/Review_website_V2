"use client";
import {
	type CSSProperties,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { MediaPoster } from "@/components/media/primitives/poster";
import { useLocale } from "@/lib/i18n/i18n-context";
import type { FinderItem } from "./finder-types";
import styles from "./featured-list-row.module.sass";

export type FeaturedListItem = FinderItem & {
	difficulty: number | null;
	isNew: boolean;
};

const POSTER_RATIO = 2 / 3;
// Posters shown side by side, unstacked, before the stack starts.
const LEADING_COUNT = 2;
// Each stacked poster is this much smaller than the one before it.
const STACK_SHRINK = 0.04;
// Share of each stacked poster the one in front covers: cover * STACK_GROWTH^(k-1), capped, with
// cover solved (at least MIN_COVER) to fit the space.
const MIN_COVER = 1 / 3;
const MAX_COVER = 0.85;
const STACK_GROWTH = 1.6;
// Without room for the leading posters (phones), just a stack of up to this many.
const STACK_ONLY_MAX = 4;

// depth: position within the stack (0 = front, also for leading posters), for z-order and dimming.
type Slot = { left: number; top: number; width: number; depth: number };
type Layout = { height: number; slots: Slot[] };

// Each stacked poster starts where the one before ends, pulled back by its own covered share.
function place(
	count: number,
	height: number,
	cover: number,
	offset: number,
): Slot[] {
	const fullWidth = height * POSTER_RATIO;
	const slots: Slot[] = [];
	let left = offset;
	for (let k = 0; k < count; k++) {
		const scale = 1 - k * STACK_SHRINK;
		const width = fullWidth * scale;
		if (k > 0) {
			left -= width * Math.min(MAX_COVER, cover * STACK_GROWTH ** (k - 1));
		}
		slots.push({ left, top: (height - height * scale) / 2, width, depth: k });
		left += width;
	}
	return slots;
}

function extent(slots: Slot[]): number {
	const last = slots[slots.length - 1];
	return last ? last.left + last.width : 0;
}

// The most posters (up to `max`) that stack within `space` from `offset`, at the gentlest cover that fits.
function fitStack(
	height: number,
	space: number,
	max: number,
	offset: number,
): Slot[] {
	for (let count = max; count > 0; count--) {
		const layoutAt = (cover: number) => place(count, height, cover, offset);
		if (extent(layoutAt(MAX_COVER)) > space) continue;
		let low = MIN_COVER;
		let high = MAX_COVER;
		if (extent(layoutAt(low)) <= space) return layoutAt(low);
		// Extent shrinks as cover rises, so bisect for the cover that just fits.
		for (let step = 0; step < 30; step++) {
			const mid = (low + high) / 2;
			if (extent(layoutAt(mid)) > space) low = mid;
			else high = mid;
		}
		return layoutAt(high);
	}
	return [];
}

// Two plain posters, then a stack in what's left; stack only when that doesn't fit.
function layoutSlots(
	height: number,
	space: number,
	gap: number,
	max: number,
): Slot[] {
	const width = height * POSTER_RATIO;
	const offset = LEADING_COUNT * (width + gap);
	if (max > LEADING_COUNT && offset + width <= space) {
		const leading = Array.from({ length: LEADING_COUNT }, (_, i) => ({
			left: i * (width + gap),
			top: 0,
			width,
			depth: 0,
		}));
		return [
			...leading,
			...fitStack(height, space, max - LEADING_COUNT, offset),
		];
	}
	return fitStack(height, space, Math.min(max, STACK_ONLY_MAX), 0);
}

// A list's card with its posters stacked beside it at the card's height; hidden until measured.
export function FeaturedListRow({
	card,
	items,
}: {
	card: ReactNode;
	items: FeaturedListItem[];
}) {
	const locale = useLocale();
	const rowRef = useRef<HTMLDivElement>(null);
	const cardRef = useRef<HTMLDivElement>(null);
	const stackRef = useRef<HTMLDivElement>(null);
	const [layout, setLayout] = useState<Layout | null>(null);

	useEffect(() => {
		const row = rowRef.current;
		const cardEl = cardRef.current;
		const stack = stackRef.current;
		if (!row || !cardEl || !stack) return;
		const update = () => {
			const height = cardEl.offsetHeight;
			const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
			const slots = layoutSlots(height, stack.clientWidth, gap, items.length);
			setLayout({ height, slots });
		};
		const observer = new ResizeObserver(update);
		observer.observe(row);
		observer.observe(cardEl);
		return () => observer.disconnect();
	}, [items.length]);

	return (
		<div ref={rowRef} className={styles.row}>
			<div ref={cardRef} className={styles.card}>
				{card}
			</div>
			<div
				ref={stackRef}
				className={styles.stack}
				style={{ height: layout?.height } as CSSProperties}>
				{layout?.slots.map((slot, i) => {
					const media = items[i];
					if (!media) return null;
					return (
						<div
							key={media.id}
							className={styles.slot}
							style={
								{
									left: slot.left,
									top: slot.top,
									width: slot.width,
									"--d": slot.depth,
								} as CSSProperties
							}>
							{/* Forced 2:3 (games/comics are usually 3:4) so the stack lines up with the card. */}
							<MediaPoster
								src={media.posterSrc}
								title={
									locale === "fr" ? (media.titleFr ?? media.title) : media.title
								}
								mediaId={media.id}
								ratio="2/3"
								difficulty={media.difficulty}
								isNew={media.isNew}
								fade={false}
							/>
						</div>
					);
				})}
			</div>
		</div>
	);
}
