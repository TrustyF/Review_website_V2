"use client";
import {
	type CSSProperties,
	Fragment,
	type MouseEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import Image from "next/image";
import { BookMarked, Gamepad2, Heart, Tv } from "lucide-react";
import { MovieIcon } from "@/components/icons/movie-icon";
import type { SectionIcon } from "@/components/home/home-section-header";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { Link } from "@/components/ui/link";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import homeStyles from "@/components/home/home-section.module.sass";
import {
	type FinderStack,
	type FinderType,
	finderCatalogHref,
} from "./finder-types";
import styles from "./finder-section.module.sass";

const TYPE_ICONS: Record<FinderType, SectionIcon> = {
	MOVIE: MovieIcon,
	TVSHOW: Tv,
	GAME: Gamepad2,
	MANGA: BookMarked,
};

// How much smaller each poster is per step away from the focused one.
const STACK_SHRINK = 0.06;
// How much of the poster before it each poster covers, in poster widths.
const STACK_OVERLAP = 0.6;
// Reveal anyway after this, so one slow poster can't hold back the whole section.
const REVEAL_TIMEOUT_MS = 2500;

function FinderCard({
	stack,
	ready,
	onSettle,
}: {
	stack: FinderStack;
	ready: boolean;
	onSettle: (id: number) => void;
}) {
	const dict = useDictionary();
	const locale = useLocale();
	const Icon = TYPE_ICONS[stack.type];
	const titles = stack.items.map((m) =>
		locale === "fr" ? (m.titleFr ?? m.title) : m.title,
	);
	// The poster in focus; hovering or tabbing to another brings it forward, carousel-style.
	const [active, setActive] = useState(0);
	const count = stack.items.length;
	const scales = stack.items.map(
		(_, i) => 1 - Math.abs(i - active) * STACK_SHRINK,
	);
	// Each poster starts where the one before it ends, minus the overlap (in poster widths).
	const offsets = scales.map((_, i) =>
		scales.slice(0, i).reduce((x, s) => x + s - STACK_OVERLAP, 0),
	);

	// Focus follows which equal slice of the stack the pointer is over, not the poster under it,
	// so a poster growing under the cursor can't flip focus back and forth.
	function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const slice = Math.floor(((e.clientX - rect.left) / rect.width) * count);
		setActive(Math.min(count - 1, Math.max(0, slice)));
	}

	return (
		<div className={styles.card}>
			<div
				className={styles.stack}
				data-ready={ready}
				onMouseMove={handleMouseMove}>
				{stack.items.map((media, i) => {
					const style = {
						"--d": Math.abs(i - active),
						"--scale": scales[i],
						"--x": offsets[i],
					} as CSSProperties;
					return (
						<Fragment key={media.id}>
							<div className={styles.slot} style={style}>
								<Link
									href={`/media/${media.id}`}
									className={styles.poster}
									title={titles[i]}
									onFocus={() => setActive(i)}>
									<Image
										src={media.posterSrc}
										alt={titles[i] ?? ""}
										width={200}
										height={300}
										onLoad={() => onSettle(media.id)}
										onError={() => onSettle(media.id)}
									/>
								</Link>
							</div>
							{/* Copy above the whole stack that fades in/out, so a poster coming to the front
							    cross-fades over its neighbour instead of popping on top. */}
							<div
								className={`${styles.slot} ${styles.front_slot}`}
								data-active={i === active}
								style={style}
								aria-hidden>
								<div className={styles.front}>
									<Image
										src={media.posterSrc}
										alt=""
										width={200}
										height={300}
									/>
								</div>
							</div>
						</Fragment>
					);
				})}
			</div>
			<Link href={finderCatalogHref(stack)} className={styles.title}>
				<Icon size={16} className={`${styles.title_icon}`} />
				<span className={styles.title_text}>
					{dict.home.finder.type[stack.type]}
				</span>
			</Link>
		</div>
	);
}

export function FinderPanel({
	stacks,
	action,
}: {
	stacks: FinderStack[];
	action?: ReactNode;
}) {
	const dict = useDictionary();
	// Every poster in the section waits for the rest, then they all fade in at once.
	const total = stacks.reduce((n, s) => n + s.items.length, 0);
	const settled = useRef(new Set<number>());
	const [ready, setReady] = useState(false);

	const onSettle = useCallback(
		(id: number) => {
			settled.current.add(id);
			if (settled.current.size >= total) setReady(true);
		},
		[total],
	);

	useEffect(() => {
		const reveal = setTimeout(() => setReady(true), REVEAL_TIMEOUT_MS);
		return () => clearTimeout(reveal);
	}, []);

	return (
		<section className={homeStyles.wrapper}>
			<HomeSectionHeader
				icon={Heart}
				title={dict.home.finder.title}
				subtitle={dict.home.finder.subtitle}
				action={action}
			/>
			<div className={`${homeStyles.body} ${styles.grid}`}>
				{stacks.map((stack) => (
					<FinderCard
						key={stack.type}
						stack={stack}
						ready={ready}
						onSettle={onSettle}
					/>
				))}
			</div>
		</section>
	);
}
