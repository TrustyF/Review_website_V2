"use client";
import { useLayoutEffect, useRef, useState } from "react";
import {
	ChevronDown,
	CircleDashed,
	Compass,
	Dices,
	RotateCcw,
} from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useOutsideClick } from "@/lib/use-outside-click";
import { useDictionary } from "@/lib/i18n/i18n-context";
import type { SectionIcon } from "@/components/home/home-section-header";
import {
	EFFORT_KEYS,
	type ExploreChoice,
	type ExploreMovie,
	MOOD_KEYS,
	TIME_KEYS,
} from "./explore-moods";
import { EFFORT_ICONS, MOOD_ICONS, TIME_ICONS } from "./explore-icons";
import type { LikedMovie } from "./explore-like";
import { ExploreMovieSearch } from "./explore-movie-search";
import { ExplorePill } from "./explore-pill";
import { ExploreResults } from "./explore-results";
import {
	type ExploreState,
	STEPS,
	type Step,
	useExploreState,
	withAnswer,
} from "./explore-state";
import styles from "./explore-sentence.module.sass";

// Each blank's answers with their menu icons.
const OPTIONS: Record<Step, [string, SectionIcon][]> = {
	mood: MOOD_KEYS.map((k) => [k, MOOD_ICONS[k]]),
	time: TIME_KEYS.map((k) => [k, TIME_ICONS[k]]),
	effort: EFFORT_KEYS.map((k) => [k, EFFORT_ICONS[k]]),
};

// One blank in the sentence: the current answer, opening a menu of the others.
function Blank({
	state,
	step,
	open,
	onOpen,
	onClose,
}: {
	state: ExploreState;
	step: Step;
	open: boolean;
	onOpen: () => void;
	onClose: () => void;
}) {
	const t = useDictionary().explore;
	const ref = useRef<HTMLDivElement>(null);
	useOutsideClick(ref, onClose, { enabled: open, escapeToo: true });
	const { choice, countFor, set } = state;
	const words = t.sentence[step] as Record<string, string>;
	const current = choice[step];

	function pick(key: string | null) {
		set(step, key);
		onClose();
	}

	return (
		<div className={styles.blank_wrapper} ref={ref}>
			<Clickable
				className={styles.blank}
				data-open={open}
				data-set={current !== null}
				aria-expanded={open}
				onClick={open ? onClose : onOpen}>
				{words[current ?? "any"]}
				<ChevronDown className={`${styles.blank_chevron}`} />
			</Clickable>
			{open && (
				<div className={styles.blank_menu}>
					<div className={styles.blank_menu_title}>{t.menuTitles[step]}</div>
					<Clickable
						className={styles.blank_option}
						aria-current={current === null}
						onClick={() => pick(null)}>
						<CircleDashed size={16} className={`${styles.blank_option_icon}`} />
						<span className={styles.blank_option_label}>{t.any}</span>
					</Clickable>
					{OPTIONS[step].map(([key, Icon]) => {
						// Greyed out when it would leave nothing to suggest.
						const empty = countFor(withAnswer(choice, step, key)) === 0;
						return (
							<Clickable
								key={key}
								className={styles.blank_option}
								aria-current={current === key}
								disabled={current !== key && empty}
								onClick={() => pick(key)}>
								<Icon size={16} className={`${styles.blank_option_icon}`} />
								{/* The phrase it puts in the sentence, so menu and sentence match. */}
								<span className={styles.blank_option_label}>{words[key]}</span>
							</Clickable>
						);
					})}
				</div>
			)}
		</div>
	);
}

type Props = {
	movies: ExploreMovie[];
	initialChoice: ExploreChoice;
	initialPicks: number[];
	initialLiked: LikedMovie | null;
};

// Mood, length and effort folded into one sentence with tappable blanks, or a movie to start from on the line below; suggestions update as you change them.
export function ExploreSentence({
	movies,
	initialChoice,
	initialPicks,
	initialLiked,
}: Props) {
	const t = useDictionary().explore;
	const state = useExploreState(
		movies,
		initialChoice,
		initialPicks,
		initialLiked,
	);
	const [open, setOpen] = useState<Step | null>(null);

	// Next keeps the old scroll when this short page's top stays on screen; arriving from far down left it part-scrolled.
	// Layout effect, so it lands before the first paint instead of visibly jumping.
	useLayoutEffect(() => {
		window.scrollTo(0, 0);
	}, []);
	const byMovie = state.movieTitle !== undefined;
	const byMood = !byMovie && STEPS.some((s) => state.choice[s] !== null);

	function blank(step: Step) {
		return (
			<Blank
				state={state}
				step={step}
				open={open === step}
				onOpen={() => setOpen(step)}
				onClose={() => setOpen((s) => (s === step ? null : s))}
			/>
		);
	}

	return (
		<div className={styles.layout}>
			<div className={styles.sentence_block}>
				<h1 className={styles.eyebrow}>
					<Compass size={14} />
					{t.title}
				</h1>
				<div className={styles.lines}>
					{/* Whichever line the suggestions don't follow is greyed out. */}
					<div className={styles.sentence} data-muted={byMovie}>
						{t.sentence.lead} {blank("mood")} {blank("time")} {blank("effort")}
					</div>
					<div
						className={`${styles.sentence} ${styles.like_line}`}
						data-muted={byMood}>
						{t.sentence.like}
						<ExploreMovieSearch state={state} />
					</div>
				</div>
				{/* Start over comes after, so Surprise me stays put when it appears. */}
				<div className={styles.actions}>
					<ExplorePill
						icon={Dices}
						label={t.surprise}
						onClick={state.surprise}
					/>
					{(byMood || byMovie) && (
						<ExplorePill
							icon={RotateCcw}
							label={t.startOver}
							onClick={state.clear}
						/>
					)}
				</div>
			</div>
			<ExploreResults state={state} />
		</div>
	);
}
