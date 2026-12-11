"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { showError } from "@/components/ui/notice/notice-store";
import type { LikedMovie } from "./explore-like";
import {
	type ExploreChoice,
	type ExploreMovie,
	matchesChoice,
	PICK_COUNT,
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

// Keeps the URL shareable. A liked movie replaces the answers, as it does in the suggestions.
function syncUrl(choice: ExploreChoice, likedId?: number) {
	const params = new URLSearchParams();
	if (likedId !== undefined) params.set("like", String(likedId));
	else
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
	initialLiked: LikedMovie | null,
) {
	const likeFailed = useDictionary().explore.likeFailed;
	const [choice, setChoice] = useState(initialChoice);
	const [pickIds, setPickIds] = useState(initialPicks);
	const [showAll, setShowAll] = useState(false);
	const [liked, setLiked] = useState(initialLiked);
	// Keys of the liked movie's traits that results must all share.
	const [traitFilter, setTraitFilter] = useState<string[]>([]);
	// Title of the movie being looked up.
	const [pendingLike, setPendingLike] = useState<string | null>(null);
	const likeRequest = useRef<AbortController | null>(null);
	useEffect(() => () => likeRequest.current?.abort(), []);

	const byId = useMemo(
		() => new Map(movies.map((m) => [m.media.id, m.media])),
		[movies],
	);
	const matches = useMemo(
		() => movies.filter((m) => matchesChoice(m, choice)),
		[movies, choice],
	);
	// The liked movie's ranked ids that share every trait in `keys`.
	function likedIdsWith(keys: string[]): number[] {
		if (!liked) return [];
		const sets = liked.traits
			.filter((t) => keys.includes(t.key))
			.map((t) => new Set(t.mediaIds));
		return liked.rankedIds.filter((id) => sets.every((s) => s.has(id)));
	}
	// Closest first for a liked movie, otherwise best rated first.
	const allMatches = liked
		? likedIdsWith(traitFilter).flatMap((id) => byId.get(id) ?? [])
		: matches
				.map((m) => m.media)
				.sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0));
	const picks = liked
		? allMatches.slice(0, PICK_COUNT)
		: pickIds.flatMap((id) => byId.get(id) ?? []);

	function countFor(next: ExploreChoice): number {
		return movies.filter((m) => matchesChoice(m, next)).length;
	}

	function dropLike() {
		likeRequest.current?.abort();
		setPendingLike(null);
		setLiked(null);
		setTraitFilter([]);
		setShowAll(false);
	}

	async function like(movie: { id: number; title: string }) {
		likeRequest.current?.abort();
		const controller = new AbortController();
		likeRequest.current = controller;
		setPendingLike(movie.title);
		try {
			const res = await fetch(`/api/explore/like/${movie.id}`, {
				signal: controller.signal,
			});
			if (!res.ok) throw new Error(`Suggestions failed: ${res.status}`);
			const found = (await res.json()) as LikedMovie;
			setLiked(found);
			setTraitFilter([]);
			setPendingLike(null);
			setShowAll(false);
			syncUrl(choice, found.id);
		} catch {
			// Aborted means something newer took over.
			if (controller.signal.aborted) return;
			setPendingLike(null);
			showError(likeFailed);
		}
	}

	// The suggestions follow either the answers or a movie, so answering drops the movie.
	function apply(next: ExploreChoice) {
		dropLike();
		setChoice(next);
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
		allMatches,
		picks,
		liked,
		pendingLike,
		movieTitle: pendingLike ?? liked?.title,
		like,
		clearLike: () => {
			dropLike();
			syncUrl(choice);
		},
		traitFilter,
		// How many results a trait leaves when toggled, given the others on.
		traitCount: (key: string) =>
			likedIdsWith(
				traitFilter.includes(key) ? traitFilter : [...traitFilter, key],
			).length,
		toggleTrait: (key: string) =>
			setTraitFilter((keys) =>
				keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key],
			),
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
