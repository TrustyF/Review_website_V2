"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Film, Search, X } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useOutsideClick } from "@/lib/use-outside-click";
import { useDictionary } from "@/lib/i18n/i18n-context";
import type { MovieSuggestion } from "./explore-like";
import type { ExploreState } from "./explore-state";
import sentenceStyles from "./explore-sentence.module.sass";
import styles from "./explore-movie-search.module.sass";

// Longer than the navbar's, since each query is a TMDB request.
const DEBOUNCE_MS = 300;

// The sentence's last blank: searches any movie, then holds the picked one.
export function ExploreMovieSearch({ state }: { state: ExploreState }) {
	const dict = useDictionary();
	const t = dict.explore;
	const [input, setInput] = useState("");
	const [open, setOpen] = useState(false);
	// items is null when the search failed.
	const [results, setResults] = useState<{
		query: string;
		items: MovieSuggestion[] | null;
	} | null>(null);
	const ref = useRef<HTMLDivElement>(null);
	useOutsideClick(ref, () => setOpen(false), {
		enabled: open,
		escapeToo: true,
	});
	const query = input.trim();

	const title = state.movieTitle;
	// Clearing a movie puts the cursor back in the search; nothing else should grab focus.
	const [justCleared, setJustCleared] = useState(false);

	useEffect(() => {
		if (!query) return;
		// Aborted on the next keystroke, so a slow earlier response can't overwrite newer results.
		const controller = new AbortController();
		const timeout = setTimeout(async () => {
			try {
				const res = await fetch(
					`/api/explore/movies?q=${encodeURIComponent(query)}`,
					{ signal: controller.signal },
				);
				if (!res.ok) throw new Error(`Search failed: ${res.status}`);
				setResults({ query, items: (await res.json()) as MovieSuggestion[] });
			} catch {
				if (!controller.signal.aborted) setResults({ query, items: null });
			}
		}, DEBOUNCE_MS);
		return () => {
			clearTimeout(timeout);
			controller.abort();
		};
	}, [query]);

	function pick(movie: MovieSuggestion) {
		setInput("");
		setOpen(false);
		setJustCleared(false);
		state.like(movie);
	}

	if (title !== undefined)
		return (
			<div className={styles.picked_wrapper}>
				<Clickable
					className={`${sentenceStyles.blank} ${styles.picked}`}
					data-set
					aria-label={t.likeClear(title)}
					onClick={() => {
						setJustCleared(true);
						state.clearLike();
					}}>
					<span className={styles.picked_title}>{title}</span>
					<X className={`${styles.icon}`} />
				</Clickable>
			</div>
		);

	const upToDate = results?.query === query;
	// The last results stay up while the next ones load, so the menu doesn't flicker.
	const items = results?.items ?? [];
	let status: string | null = null;
	if (upToDate && results.items === null) status = dict.nav.search.searchFailed;
	else if (items.length === 0)
		status = upToDate ? dict.nav.search.noMatches : dict.nav.search.searching;

	return (
		<div className={styles.wrapper} ref={ref}>
			<form
				role="search"
				className={styles.field}
				onSubmit={(e) => {
					e.preventDefault();
					// Enter takes the top result, once it's for what's typed.
					if (upToDate && items[0]) pick(items[0]);
				}}>
				<Search className={`${styles.icon}`} />
				<input
					type="text"
					className={styles.input}
					placeholder={t.likePlaceholder}
					aria-label={t.likePlaceholder}
					autoComplete="off"
					autoFocus={justCleared}
					enterKeyHint="search"
					value={input}
					onChange={(e) => {
						setInput(e.target.value);
						setOpen(true);
					}}
					onFocus={() => setOpen(true)}
				/>
			</form>
			{open && query && (
				<div className={`${sentenceStyles.blank_menu} ${styles.menu}`}>
					{status ? (
						<div className={styles.status}>{status}</div>
					) : (
						items.map((movie) => (
							<Clickable
								key={movie.id}
								className={styles.option}
								onClick={() => pick(movie)}>
								<span className={styles.poster}>
									{movie.posterSrc ? (
										<Image
											src={movie.posterSrc}
											alt=""
											width={154}
											height={231}
										/>
									) : (
										<Film size={20} />
									)}
								</span>
								<span className={styles.option_title}>{movie.title}</span>
								{movie.year && (
									<span className={styles.option_year}>{movie.year}</span>
								)}
							</Clickable>
						))
					)}
				</div>
			)}
		</div>
	);
}
