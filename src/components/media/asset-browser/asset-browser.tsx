"use client";
import { useEffect, useRef, useState } from "react";
import { showError } from "@/components/ui/notice/notice-store";
import { Clickable } from "@/components/ui/clickable";
import { ImagePicker } from "@/components/media/media-management/media-editor/components/image-picker";
import {
	getAlternativeBanners,
	getAlternativePosters,
} from "@/components/media/media-management/media-editor/media-image-actions";
import {
	AssetBrowserSearchResult,
	searchMediaLibrary,
} from "./asset-browser-actions";
import { InlineChevron } from "@/components/ui/inline-chevron";
import styles from "./asset-browser.module.sass";

type Tab = "banner" | "poster";

type Props = {
	// Kept mounted to preserve state even when closed; only controls visibility.
	isOpen: boolean;
	// Returns same-origin /api/image-proxy URL; caller decides what to do with it
	onSelect: (url: string) => void;
	onClose: () => void;
};

// Search-then-browse modal: find title in library, pick one of its posters/banners. Reuses provider-fetched alternates and grid as media editor's pickers, without specific media context.
export function AssetBrowser({ isOpen, onSelect, onClose }: Props) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<AssetBrowserSearchResult[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [selected, setSelected] = useState<AssetBrowserSearchResult | null>(
		null,
	);
	// Banners are what this browser gets used for most (see the digest
	// banner) — defaults to that tab rather than posters.
	const [tab, setTab] = useState<Tab>("banner");
	const searchInputRef = useRef<HTMLInputElement>(null);

	// The panel stays mounted while closed (see the isOpen doc comment above),
	// so autoFocus only fires once — refocus explicitly whenever it reopens.
	useEffect(() => {
		if (isOpen && !selected) searchInputRef.current?.focus();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isOpen]);

	async function handleSearch(value: string) {
		setQuery(value);
		const trimmed = value.trim();
		if (!trimmed) {
			setResults([]);
			return;
		}
		setIsSearching(true);
		try {
			setResults(await searchMediaLibrary(trimmed));
		} catch {
			// Admin-only, so English like the rest of the admin UI.
			showError("Search failed. Try again.");
		} finally {
			setIsSearching(false);
		}
	}

	return (
		<div className={styles.backdrop} hidden={!isOpen} onClick={onClose}>
			<div className={styles.panel} onClick={(e) => e.stopPropagation()}>
				<div className={styles.header}>
					{selected ? (
						<Clickable
							className={styles.back}
							onClick={() => setSelected(null)}>
							<InlineChevron direction="left" />
							Back to search
						</Clickable>
					) : (
						<span>Browse posters &amp; banners</span>
					)}
					<Clickable
						className={styles.close}
						onClick={onClose}
						aria-label="Close">
						×
					</Clickable>
				</div>

				{!selected && (
					<div className={styles.search_step}>
						<input
							ref={searchInputRef}
							className={styles.search_input}
							type="text"
							placeholder="Search a title…"
							value={query}
							onChange={(e) => handleSearch(e.target.value)}
							autoFocus
						/>
						{isSearching && <div className={styles.status}>Searching…</div>}
						{!isSearching && query.trim() && results.length === 0 && (
							<div className={styles.status}>No matches.</div>
						)}
						<div className={styles.results}>
							{results.map((result) => (
								<Clickable
									key={result.id}
									className={styles.result}
									onClick={() => setSelected(result)}>
									{/* Already-hosted through our own poster route, so next/image isn't needed for host-allowlisting reasons — plain <img> just to avoid the extra layout-shift config for a small fixed-size thumb. */}
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										src={result.posterSrc}
										alt=""
										className={styles.result_poster}
									/>
									<span className={styles.result_title}>{result.title}</span>
								</Clickable>
							))}
						</div>
					</div>
				)}

				{selected && (
					<div className={styles.picker_step}>
						<div className={styles.picker_title}>{selected.title}</div>
						<div className={styles.tabs}>
							<Clickable
								className={`${styles.tab} ${tab === "banner" ? styles.tab_active : ""}`}
								onClick={() => setTab("banner")}>
								Banners
							</Clickable>
							<Clickable
								className={`${styles.tab} ${tab === "poster" ? styles.tab_active : ""}`}
								onClick={() => setTab("poster")}>
								Posters
							</Clickable>
						</div>
						{selected.externalId ? (
							<ImagePicker
								key={`${selected.id}-${tab}`}
								draft={selected}
								fetchOptions={
									tab === "poster"
										? getAlternativePosters
										: getAlternativeBanners
								}
								onPick={(image) => onSelect(image.previewSrc)}
								altText={`${selected.title} ${tab}`}
								errorText="Failed to load images. Try again."
								optionAspectRatio={tab === "banner" ? "16/9" : undefined}
							/>
						) : (
							<div className={styles.status}>
								No provider match for this title — nothing to browse.
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
