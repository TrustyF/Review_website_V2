"use client";
import { useMemo, useState } from "react";
import {
	type ExploreChoice,
	type ExploreMovie,
	matchesChoice,
	samplePicks,
	surpriseChoice,
} from "./explore-moods";

export const STEPS = ["mood", "time", "effort"] as const;
export type Step = (typeof STEPS)[number];

export const NO_CHOICE: ExploreChoice = {
	mood: null,
	time: null,
	effort: null,
};

export function withAnswer(
	choice: ExploreChoice,
	step: Step,
	key: string | null,
): ExploreChoice {
	return { ...choice, [step]: key } as ExploreChoice;
}

// Only ever called from click handlers, never during render.
function random(): number {
	return Math.random();
}

// Keeps the URL shareable.
function syncUrl(choice: ExploreChoice) {
	const params = new URLSearchParams();
	for (const s of STEPS) {
		const value = choice[s];
		if (value) params.set(s, value);
	}
	const query = params.toString();
	window.history.replaceState(
		null,
		"",
		query ? `/explore?${query}` : "/explore",
	);
}

// Choice, picks and "see all"; every change redraws picks right away.
export function useExploreState(
	movies: ExploreMovie[],
	initialChoice: ExploreChoice,
	initialPicks: number[],
) {
	const [choice, setChoice] = useState(initialChoice);
	const [pickIds, setPickIds] = useState(initialPicks);
	const [showAll, setShowAll] = useState(false);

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

	function apply(next: ExploreChoice) {
		setChoice(next);
		setShowAll(false);
		setPickIds(
			samplePicks(
				movies.filter((m) => matchesChoice(m, next)),
				new Set(),
				random,
			).map((m) => m.media.id),
		);
		syncUrl(next);
	}

	return {
		choice,
		matches,
		allMatches,
		picks,
		pickIds,
		showAll,
		setShowAll,
		countFor,
		set: (step: Step, key: string | null) =>
			apply(withAnswer(choice, step, key)),
		// Tapping the current answer clears it.
		toggle: (step: Step, key: string) =>
			apply(withAnswer(choice, step, choice[step] === key ? null : key)),
		surprise: () => {
			const next = surpriseChoice(movies, random);
			if (next) apply(next);
		},
		clear: () => apply(NO_CHOICE),
		spin: () =>
			setPickIds(
				samplePicks(matches, new Set(pickIds), random).map((m) => m.media.id),
			),
	};
}

export type ExploreState = ReturnType<typeof useExploreState>;
