"use client";
import { useState } from "react";
import { showError } from "@/components/ui/notice/notice-store";
import { Clickable } from "@/components/ui/clickable";
import { InlineChevron } from "@/components/ui/inline-chevron";
import {
	PickerModal,
	PickerSearch,
} from "@/components/media/picker-modal/picker-modal";
import { ImagePicker } from "@/components/media/media-management/media-editor/components/image-picker";
import {
	getAlternativeBanners,
	getAlternativePosters,
} from "@/components/media/media-management/media-editor/media-image-actions";
import { useDebouncedSearch } from "@/lib/use-debounced-search";
import {
	AssetBrowserSearchResult,
	searchMediaLibrary,
} from "./asset-browser-actions";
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
	const { results, isSearching } = useDebouncedSearch(
		query,
		searchMediaLibrary,
		{
			// Admin-only, so English like the rest of the admin UI.
			onError: () => showError("Search failed. Try again."),
		},
	);
	const [selected, setSelected] = useState<AssetBrowserSearchResult | null>(
		null,
	);
	// Banners are what this browser gets used for most (see the digest
	// banner) — defaults to that tab rather than posters.
	const [tab, setTab] = useState<Tab>("banner");

	return (
		<PickerModal
			isOpen={isOpen}
			onClose={onClose}
			header={
				selected ? (
					<Clickable className={styles.back} onClick={() => setSelected(null)}>
						<InlineChevron direction="left" />
						Back to search
					</Clickable>
				) : (
					<span>Browse posters &amp; banners</span>
				)
			}>
			{!selected && (
				<PickerSearch
					active={isOpen}
					query={query}
					onQueryChange={setQuery}
					results={results}
					isSearching={isSearching}
					onPick={setSelected}
				/>
			)}

			{selected && (
				<div className={styles.picker_step}>
					<div className={styles.picker_title}>{selected.title}</div>
					<div className={styles.tabs}>
						<Clickable
							className={styles.tab}
							data-active={tab === "banner"}
							onClick={() => setTab("banner")}>
							Banners
						</Clickable>
						<Clickable
							className={styles.tab}
							data-active={tab === "poster"}
							onClick={() => setTab("poster")}>
							Posters
						</Clickable>
					</div>
					{selected.externalId ? (
						<ImagePicker
							key={`${selected.id}-${tab}`}
							draft={selected}
							fetchOptions={
								tab === "poster" ? getAlternativePosters : getAlternativeBanners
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
		</PickerModal>
	);
}
