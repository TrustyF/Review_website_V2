"use client";
import {
	type CSSProperties,
	Fragment,
	type MouseEvent,
	useState,
	useTransition,
} from "react";
import Image from "next/image";
import { BookMarked, Compass, Gamepad2, Tv } from "lucide-react";
import { MovieIcon } from "@/components/icons/movie-icon";
import type { SectionIcon } from "@/components/home/home-section-header";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { SpinButton } from "@/components/home/spin-button/spin-button";
import { Link } from "@/components/ui/link";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import homeStyles from "@/components/home/home-section.module.sass";
import { fetchFinderStacks } from "./finder-actions";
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

function FinderCard({ stack }: { stack: FinderStack }) {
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
			<div className={styles.stack} onMouseMove={handleMouseMove}>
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

export function FinderPanel({ initial }: { initial: FinderStack[] }) {
	const dict = useDictionary();
	const [stacks, setStacks] = useState(initial);
	const [isPending, startTransition] = useTransition();

	function spin() {
		startTransition(async () => {
			const next = await fetchFinderStacks(
				stacks.flatMap((s) => s.items.map((m) => m.id)),
			);
			if (next.length > 0) startTransition(() => setStacks(next));
		});
	}

	return (
		<section className={homeStyles.wrapper}>
			<HomeSectionHeader
				icon={Compass}
				title={dict.home.finder.title}
				subtitle={dict.home.finder.subtitle}
				action={<SpinButton onSpin={spin} pending={isPending} />}
			/>
			<div
				className={`${homeStyles.body} ${styles.grid} ${isPending ? homeStyles.pending : ""}`}>
				{stacks.map((stack) => (
					// Keyed by its first pick, so a spun stack starts focused on the front poster again.
					<FinderCard
						key={`${stack.type}-${stack.items[0]?.id}`}
						stack={stack}
					/>
				))}
			</div>
		</section>
	);
}
