"use client";
import { useEffect, useRef, useState } from "react";

type Options = {
	delayMs?: number;
	onError?: (() => void) | undefined;
};

// Runs `search` once typing pauses; an empty query clears the results. A newer query drops older responses.
export function useDebouncedSearch<T>(
	query: string,
	search: (query: string) => Promise<T[]>,
	{ delayMs = 200, onError }: Options = {},
) {
	const [results, setResults] = useState<T[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	// Refs, so an inline callback from the caller doesn't restart the search every render.
	const searchRef = useRef(search);
	const onErrorRef = useRef(onError);
	useEffect(() => {
		searchRef.current = search;
		onErrorRef.current = onError;
	});

	useEffect(() => {
		const trimmed = query.trim();
		let cancelled = false;
		// setState runs in the timeout, not the effect body.
		const timeout = setTimeout(
			() => {
				if (!trimmed) {
					setResults([]);
					setIsSearching(false);
					return;
				}
				setIsSearching(true);
				searchRef
					.current(trimmed)
					.then((rows) => {
						if (!cancelled) setResults(rows);
					})
					.catch(() => {
						if (!cancelled) onErrorRef.current?.();
					})
					.finally(() => {
						if (!cancelled) setIsSearching(false);
					});
			},
			trimmed ? delayMs : 0,
		);
		return () => {
			cancelled = true;
			clearTimeout(timeout);
		};
	}, [query, delayMs]);

	return { results, setResults, isSearching };
}
