"use client";
import type { MediaKind } from "@/lib/media-kind";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
		setIsOpen(false);
		setIsExpanded(false);
	}

	// Portaled to document.body (not inside .overlay) so can render wider than search bar and isn't clipped by navbar's overflow/stacking context.
	const dropdown =
		isExpanded && isOpen && dropdownPos && typeof document !== "undefined"
			? createPortal(
					<div
						ref={dropdownRef}
						className={styles.dropdown}
						style={{
							top: dropdownPos.top,
							right: dropdownPos.right,
						}}>
						{error ? (
							<div className={styles.status}>{error}</div>
						) : results.length > 0 ? (
							results.map((result) => (
								<Link
									href={
										result.kind === "media"
											? `/media/${result.id}`
											: result.kind === "person"
												? `/credits/person/${result.id}`
												: `/credits/company/${result.id}`
									}
									key={`${result.kind}-${result.id}`}
									className={styles.result}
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
