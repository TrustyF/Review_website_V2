"use client";
import type { MediaKind } from "@/lib/media-kind";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import Image from "next/image";
import { Building2, Search, UserRound } from "lucide-react";
import { MediaType } from "@prisma/client";
import type { GlobalSearchResult } from "@/components/search/search-query";
import { useOutsideClick } from "@/lib/use-outside-click";
import { useIsMobileViewport } from "@/lib/use-is-mobile-viewport";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./nav-search.module.sass";

// Wait after the last keystroke before querying; short since stale requests get aborted.
const DEBOUNCE_MS = 250;

// Avoids React's "useLayoutEffect does nothing on the server" warning.
const useIsomorphicLayoutEffect =
	typeof window !== "undefined" ? useLayoutEffect : useEffect;

const VIEWPORT_MARGIN = 8;

// Right-anchored so dropdown grows to fit content, stays aligned.
type DropdownPosition = { top: number; right: number };

function resultHref(result: GlobalSearchResult): string {
	if (result.kind === "media") return `/media/${result.id}`;
	if (result.kind === "person") return `/credits/person/${result.id}`;
	return `/credits/company/${result.id}`;
}

function searchPageHref(query: string): string {
	return `/search?q=${encodeURIComponent(query.trim())}`;
}

// Media-agnostic navbar search: trigger expands inline with animated width.
// iconSize: the mobile bar bumps it to match its hamburger.
export function NavSearch({ iconSize = 18 }: { iconSize?: number }) {
	const dict = useDictionary();
	const typeLabels: Record<MediaKind, string> = {
		[MediaType.MOVIE]: dict.nav.search.typeLabels.movie,
		SHORT: dict.nav.search.typeLabels.short,
		[MediaType.TVSHOW]: dict.nav.search.typeLabels.tvShow,
		[MediaType.MANGA]: dict.nav.search.typeLabels.manga,
		[MediaType.COMIC]: dict.nav.search.typeLabels.comic,
		[MediaType.GAME]: dict.nav.search.typeLabels.game,
		[MediaType.BOOK]: dict.nav.search.typeLabels.book,
	};
	const router = useRouter();
	const isMobile = useIsMobileViewport();
	const [input, setInput] = useState("");
	const [results, setResults] = useState<GlobalSearchResult[]>([]);
	const [isOpen, setIsOpen] = useState(false);
	const [isExpanded, setIsExpanded] = useState(false);
	const [isSearching, setIsSearching] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const overlayRef = useRef<HTMLDivElement>(null);
	const dropdownRef = useRef<HTMLDivElement>(null);
	const [dropdownPos, setDropdownPos] = useState<DropdownPosition | null>(null);
	// Keyboard highlight within results; -1 means none (Enter opens the full search page).
	const [activeIndex, setActiveIndex] = useState(-1);
	const listboxId = useId();

	// Dropdown is portaled apart from the wrapper (see below), so a click
	// inside it must count as "inside" too, same as PosterQuickEditButton.
	useOutsideClick([containerRef, dropdownRef], collapseSearch, {
		enabled: isExpanded,
	});

	// Portaled to document.body to exceed search bar width; position via JS
	useIsomorphicLayoutEffect(() => {
		if (!isExpanded || !isOpen || !overlayRef.current) return;

		function update() {
			const rect = overlayRef.current!.getBoundingClientRect();
			const right = Math.max(window.innerWidth - rect.right, VIEWPORT_MARGIN);
			setDropdownPos({ top: rect.bottom + 8, right });
		}

		update();
		window.addEventListener("resize", update);
		window.addEventListener("scroll", update, true);
		return () => {
			window.removeEventListener("resize", update);
			window.removeEventListener("scroll", update, true);
		};
	}, [isExpanded, isOpen]);

	// Autofocus on expand, since no click landed on the input itself.
	useEffect(() => {
		if (isExpanded) inputRef.current?.focus();
	}, [isExpanded]);

	useEffect(() => {
		if (!input.trim()) return;

		// Aborted on the next keystroke, so a slow earlier response can't overwrite newer results.
		const controller = new AbortController();
		const timeout = setTimeout(() => {
			setIsSearching(true);
			setError(null);
			fetch(`/api/search?q=${encodeURIComponent(input)}`, {
				signal: controller.signal,
			})
				.then((res) => {
					if (!res.ok) throw new Error(`Search failed: ${res.status}`);
					return res.json() as Promise<GlobalSearchResult[]>;
				})
				.then((results) => {
					setResults(results);
					setActiveIndex(-1);
					setIsSearching(false);
				})
				.catch(() => {
					if (!controller.signal.aborted) {
						setError(dict.nav.search.searchFailed);
					}
					setIsSearching(false);
				});
		}, DEBOUNCE_MS);
		return () => {
			clearTimeout(timeout);
			controller.abort();
		};
	}, [input, dict.nav.search.searchFailed]);

	function handleQueryChange(value: string) {
		setInput(value);
		if (value.trim()) {
			setIsOpen(true);
		} else {
			setResults([]);
			setError(null);
			setIsOpen(false);
		}
	}

	// Collapses back to just the trigger icon.
	function collapseSearch() {
		setInput("");
		setResults([]);
		setActiveIndex(-1);
		setIsOpen(false);
		setIsExpanded(false);
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.key === "Escape") {
			e.preventDefault();
			collapseSearch();
			return;
		}
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			if (!results.length) return;
			e.preventDefault();
			setIsOpen(true);
			const step = e.key === "ArrowDown" ? 1 : -1;
			setActiveIndex((i) => {
				const next = i + step;
				if (next < -1) return results.length - 1;
				if (next >= results.length) return -1;
				return next;
			});
			return;
		}
		if (e.key === "Enter" && input.trim()) {
			e.preventDefault();
			const active = results[activeIndex];
			router.push(active ? resultHref(active) : searchPageHref(input));
			collapseSearch();
		}
	}

	// Portaled to document.body (not inside .overlay) so can render wider than search bar and isn't clipped by navbar's overflow/stacking context.
	const dropdown =
		isExpanded && isOpen && dropdownPos && typeof document !== "undefined"
			? createPortal(
					<div
						ref={dropdownRef}
						id={listboxId}
						role="listbox"
						aria-label={dict.nav.search.ariaLabel}
						className={styles.dropdown}
						style={{
							top: dropdownPos.top,
							right: dropdownPos.right,
						}}>
						{error ? (
							<div className={styles.status}>{error}</div>
						) : results.length > 0 ? (
							results.map((result, index) => (
								<Link
									href={resultHref(result)}
									key={`${result.kind}-${result.id}`}
									id={`${listboxId}-${index}`}
									role="option"
									aria-selected={index === activeIndex}
									className={styles.result}
									data-active={index === activeIndex}
									onClick={collapseSearch}>
									{result.kind === "media" ? (
										<Image
											src={result.posterSrc}
											alt=""
											width={64}
											height={80}
											className={styles.result_poster}
										/>
									) : result.kind === "person" && result.photoSrc ? (
										<Image
											src={result.photoSrc}
											alt=""
											width={64}
											height={80}
											className={styles.result_poster}
										/>
									) : (
										<span className={styles.result_poster_placeholder}>
											{result.kind === "company" ? (
												<Building2 size={24} />
											) : (
												<UserRound size={24} />
											)}
										</span>
									)}
									<div className={styles.result_info}>
										<div className={styles.result_title}>
											{result.kind === "media" ? result.title : result.name}
										</div>
										<div className={styles.result_meta}>
											{result.kind === "media" ? (
												<>
													{typeLabels[result.type]}
													{result.releaseDate && (
														<> - {new Date(result.releaseDate).getFullYear()}</>
													)}
												</>
											) : (
												<>
													{result.mainRole} - {result.creditCount}{" "}
													{result.creditCount === 1
														? dict.nav.search.credit
														: dict.nav.search.credits}
												</>
											)}
										</div>
									</div>
								</Link>
							))
						) : (
							<div className={styles.status}>
								{isSearching
									? dict.nav.search.searching
									: dict.nav.search.noMatches}
							</div>
						)}
						{!error && input.trim() && (
							<Link
								href={searchPageHref(input)}
								className={styles.see_all}
								onClick={collapseSearch}>
								{dict.nav.search.seeAllResults}
							</Link>
						)}
					</div>,
					document.body,
				)
			: null;

	return (
		<div className={styles.wrapper} ref={containerRef}>
			{/* Always mounted so .expanded animates width instead of mount/unmount;
			tabIndex/aria-hidden keep the width:0 input out of tab order while collapsed. */}
			<div
				ref={overlayRef}
				className={`${styles.overlay} ${isExpanded ? styles.expanded : ""}`}>
				<input
					ref={inputRef}
					type="text"
					className={styles.input}
					placeholder={dict.nav.search.placeholder}
					aria-label={dict.nav.search.ariaLabel}
					role="combobox"
					aria-expanded={isExpanded && isOpen}
					aria-controls={listboxId}
					aria-autocomplete="list"
					aria-activedescendant={
						activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined
					}
					onKeyDown={handleKeyDown}
					value={input}
					tabIndex={isExpanded ? 0 : -1}
					aria-hidden={!isExpanded}
					onChange={(e) => handleQueryChange(e.target.value)}
					onFocus={(e) => {
						// Mobile drawer has no room for the results dropdown, so
						// send it to the dedicated search page instead.
						if (isMobile) {
							e.target.blur();
							router.push("/search");
							return;
						}
						e.target.select();
						if (input.trim()) setIsOpen(true);
					}}
				/>
			</div>
			<Clickable
				className={styles.trigger}
				aria-label={dict.nav.search.ariaLabel}
				aria-pressed={isExpanded}
				onClick={() => {
					// Mobile has no room for the dropdown, so send it to the
					// dedicated search page instead of expanding inline.
					if (isMobile) {
						router.push("/search");
						return;
					}
					setIsExpanded((expanded) => !expanded);
				}}>
				<Search size={iconSize} />
			</Clickable>
			{dropdown}
		</div>
	);
}
