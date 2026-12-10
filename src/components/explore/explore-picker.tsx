"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dices, RotateCcw, SkipForward, Sparkles } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { OneRowMediaGrid } from "@/components/media/media-grids/one-row-media-grid/one-row-media-grid";
import {
	HomeSectionHeader,
	type SectionIcon,
} from "@/components/home/home-section-header";
import { SpinButton } from "@/components/home/spin-button/spin-button";
import { useDictionary } from "@/lib/i18n/i18n-context";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import homeStyles from "@/components/home/home-section.module.sass";
import {
	EFFORT_KEYS,
	EXPLORE_MIN_RATING,
	type ExploreChoice,
	type ExploreMovie,
	MOOD_KEYS,
	matchesChoice,
	PICK_COUNT,
	samplePicks,
	surpriseChoice,
	TIME_KEYS,
} from "./explore-moods";
import { EFFORT_ICONS, MOOD_ICONS, TIME_ICONS } from "./explore-icons";
import styles from "./explore-page.module.sass";

const STEPS = ["mood", "time", "effort"] as const;
type Step = (typeof STEPS)[number];
const DONE = STEPS.length;
// Keys for the pill buttons under the answers, so they can pop like an answer.
const SKIP = "skip";
const SURPRISE = "surprise";
// Long enough to see the chosen answer pop before the next question slides in.
const ADVANCE_MS = 320;

// Only ever called from click handlers, never during render.
function random(): number {
	return Math.random();
}

type Option = { key: string; icon: SectionIcon; label: string; hint?: string };

function optionsFor(step: Step, t: Dictionary["explore"]): Option[] {
	switch (step) {
		case "mood":
			return MOOD_KEYS.map((k) => ({
				key: k,
				icon: MOOD_ICONS[k],
				label: t.moods[k],
			}));
		case "time":
			return TIME_KEYS.map((k) => ({
				key: k,
				icon: TIME_ICONS[k],
				label: t.times[k],
				hint: t.timeHints[k],
			}));
		case "effort":
			return EFFORT_KEYS.map((k) => ({
				key: k,
				icon: EFFORT_ICONS[k],
				label: t.efforts[k],
				hint: t.effortHints[k],
			}));
	}
}

function withAnswer(
	choice: ExploreChoice,
	step: Step,
	key: string | null,
): ExploreChoice {
	return { ...choice, [step]: key } as ExploreChoice;
}

type PillButtonProps = {
	icon: SectionIcon;
	label: string;
	// Plays the same pop as a tapped answer.
	popping: boolean;
	pressed?: boolean;
	onClick: () => void;
};

function PillButton({
	icon: Icon,
	label,
	popping,
	pressed,
	onClick,
}: PillButtonProps) {
	return (
		<Clickable
			className={`${styles.choice_button} ${popping ? styles.choice_button_chosen : ""}`}
			{...(pressed !== undefined && { "aria-pressed": pressed })}
			onClick={onClick}>
			<Icon size={18} className={`${styles.choice_icon}`} />
			<span className={styles.choice_label}>{label}</span>
		</Clickable>
	);
}

type Props = {
	movies: ExploreMovie[];
	initialChoice: ExploreChoice;
	// Drawn on the server, so a shared link arrives with suggestions in place.
	initialPicks: number[];
};

export function ExplorePicker({ movies, initialChoice, initialPicks }: Props) {
	const dict = useDictionary();
	const t = dict.explore;
	// A link with answers in it opens with every question answered and the results showing.
	const startsDone = STEPS.some((s) => initialChoice[s] !== null);
	const [choice, setChoice] = useState(initialChoice);
	// Questions up to this one are open; DONE means all answered.
	const [step, setStep] = useState(startsDone ? DONE : 0);
	// The button popping while the next question waits, as `${step}:${key}`.
	const [chosen, setChosen] = useState<string | null>(null);
	const [pickIds, setPickIds] = useState(initialPicks);
	// "See all" expands in place: moods aren't a catalog filter, so there's no page to link to.
	const [showAll, setShowAll] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	// The newest question (or the results), scrolled into view after the user moves on.
	const latest = useRef<HTMLDivElement>(null);
	const scrollPending = useRef(false);

	useEffect(
		() => () => {
			if (timer.current) clearTimeout(timer.current);
		},
		[],
	);

	useEffect(() => {
		if (!scrollPending.current) return;
		scrollPending.current = false;
		const reduce = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		latest.current?.scrollIntoView({
			behavior: reduce ? "auto" : "smooth",
			block: "nearest",
		});
	}, [step]);

	const byId = useMemo(
		() => new Map(movies.map((m) => [m.media.id, m.media])),
		[movies],
	);
	const matches = useMemo(
		() => movies.filter((m) => matchesChoice(m, choice)),
		[movies, choice],
	);
	const allMatches = useMemo(
		() =>
			matches
				.map((m) => m.media)
				.sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0)),
		[matches],
	);
	const picks = pickIds.flatMap((id) => byId.get(id) ?? []);

	function countFor(next: ExploreChoice): number {
		return movies.filter((m) => matchesChoice(m, next)).length;
	}

	// Pops the tapped button, then runs `then` once the animation has played.
	function popThen(key: string, then: () => void) {
		if (timer.current) return;
		setChosen(key);
		timer.current = setTimeout(() => {
			timer.current = null;
			setChosen(null);
			then();
		}, ADVANCE_MS);
	}

	function goToStep(next: number) {
		scrollPending.current = true;
		setStep(next);
	}

	// Draws picks and keeps the URL shareable.
	function showResults(next: ExploreChoice) {
		setShowAll(false);
		setPickIds(
			samplePicks(
				movies.filter((m) => matchesChoice(m, next)),
				new Set(),
				random,
			).map((m) => m.media.id),
		);
		const params = new URLSearchParams();
		for (const s of STEPS) {
			const value = next[s];
			if (value) params.set(s, value);
		}
		const query = params.toString();
		window.history.replaceState(
			null,
			"",
			query ? `/explore?${query}` : "/explore",
		);
	}

	function answer(i: number, key: string | null) {
		if (timer.current) return;
		const s = STEPS[i]!;
		const next = withAnswer(choice, s, key);
		setChoice(next);
		popThen(`${i}:${key ?? SKIP}`, () => {
			// An earlier question changed: later answers stay, results refresh if showing.
			if (i < step) {
				if (step === DONE) showResults(next);
				return;
			}
			if (i + 1 >= DONE) showResults(next);
			goToStep(i + 1);
		});
	}

	function surprise() {
		const next = surpriseChoice(movies, random);
		if (!next) return;
		popThen(`${step}:${SURPRISE}`, () => {
			setChoice(next);
			showResults(next);
			goToStep(DONE);
		});
	}

	function startOver() {
		if (timer.current) clearTimeout(timer.current);
		timer.current = null;
		setChosen(null);
		setChoice({ mood: null, time: null, effort: null });
		setShowAll(false);
		goToStep(0);
		window.history.replaceState(null, "", "/explore");
	}

	function spin() {
		setPickIds(
			samplePicks(matches, new Set(pickIds), random).map((m) => m.media.id),
		);
	}

	return (
		<div className={styles.picker}>
			{STEPS.slice(0, step + 1).map((s, i) => {
				const answered = i < step;
				return (
					// Keyed by step, so only a newly opened question plays the slide-in.
					<div
						key={s}
						ref={i === step ? latest : undefined}
						className={`${styles.question} ${answered ? styles.question_answered : ""}`}>
						<h2 className={styles.question_title}>{t.questions[s]}</h2>
						<div className={styles.options}>
							{optionsFor(s, t).map(({ key, icon: Icon, label, hint }) => {
								const selected = choice[s] === key;
								return (
									<Clickable
										key={key}
										className={`${styles.option} ${chosen === `${i}:${key}` ? styles.option_chosen : ""}`}
										aria-pressed={selected}
										// Greyed out when it would leave nothing to suggest.
										disabled={
											!selected && countFor(withAnswer(choice, s, key)) === 0
										}
										onClick={() => answer(i, key)}>
										<span className={styles.option_circle}>
											<Icon size={28} />
										</span>
										<span className={styles.option_label}>{label}</span>
										{hint && <span className={styles.option_hint}>{hint}</span>}
									</Clickable>
								);
							})}
						</div>
						<div className={styles.question_buttons}>
							<PillButton
								icon={SkipForward}
								label={t.skip}
								popping={chosen === `${i}:${SKIP}`}
								pressed={answered && choice[s] === null}
								onClick={() => answer(i, null)}
							/>
							{!answered && (
								<PillButton
									icon={Dices}
									label={t.surprise}
									popping={chosen === `${i}:${SURPRISE}`}
									onClick={surprise}
								/>
							)}
						</div>
					</div>
				);
			})}

			{step === DONE && (
				<div ref={latest} className={styles.results}>
					<div className={styles.done_buttons}>
						<PillButton
							icon={RotateCcw}
							label={t.startOver}
							popping={false}
							onClick={startOver}
						/>
						<PillButton
							icon={Dices}
							label={t.surprise}
							popping={chosen === `${DONE}:${SURPRISE}`}
							onClick={surprise}
						/>
					</div>
					<section className={homeStyles.wrapper}>
						<HomeSectionHeader
							icon={Sparkles}
							title={t.picksTitle}
							subtitle={t.matchCount(matches.length, EXPLORE_MIN_RATING)}
							action={
								matches.length > PICK_COUNT && (
									<>
										{!showAll && <SpinButton onSpin={spin} pending={false} />}
										<Clickable
											className={homeStyles.see_all}
											aria-pressed={showAll}
											onClick={() => setShowAll((v) => !v)}>
											{showAll ? t.showFewer : dict.home.seeAll}
										</Clickable>
									</>
								)
							}
						/>
						{/* Keyed by the picks, so each new draw fades in. */}
						<div
							key={`${pickIds.join("-")}-${showAll}`}
							className={styles.results_body}>
							{picks.length === 0 ? (
								<p className={styles.empty}>{t.noMatches}</p>
							) : showAll ? (
								<LazyMediaGrid items={allMatches} />
							) : (
								<OneRowMediaGrid items={picks} />
							)}
						</div>
					</section>
				</div>
			)}
		</div>
	);
}
