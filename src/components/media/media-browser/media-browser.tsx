"use client";
import { useState } from "react";
import { showError } from "@/components/ui/notice/notice-store";
import {
	PickerModal,
	PickerSearch,
} from "@/components/media/picker-modal/picker-modal";
import { SeenBadge } from "@/components/watched/seen-badge/seen-badge";
import { useDebouncedSearch } from "@/lib/use-debounced-search";
import {
	MediaBrowserSearchResult,
	searchMediaBrowser,
} from "./media-browser-actions";

type Props = {
	// Kept mounted to preserve state even when closed; only controls visibility.
	isOpen: boolean;
	// Excluded from results (e.g. media already on the list being added to).
	excludeMediaIds?: number[] | undefined;
	// Read-only "already seen" badge, keyed by media id — see SeenBadge.
	seenMediaIds?: Set<number> | undefined;
	// Hands off the full picked media identity; caller decides what to do with it.
	onSelect: (result: MediaBrowserSearchResult) => void;
	onClose: () => void;
};

// Search-and-pick modal for any flow that needs to find a media item and hand it off
// elsewhere — the general-purpose sibling of AssetBrowser, which browses one title's artwork instead of picking the title itself.
export function MediaBrowser({
	isOpen,
	excludeMediaIds,
	seenMediaIds,
	onSelect,
	onClose,
}: Props) {
	const [query, setQuery] = useState("");
	const { results, isSearching } = useDebouncedSearch(
		query,
		(q) => searchMediaBrowser(q, excludeMediaIds),
		// Admin-only, so English like the rest of the admin UI.
		{ onError: () => showError("Search failed. Try again.") },
	);

	return (
		<PickerModal
			isOpen={isOpen}
			onClose={onClose}
			header={<span>Browse media</span>}>
			<PickerSearch
				active={isOpen}
				query={query}
				onQueryChange={setQuery}
				results={results}
				isSearching={isSearching}
				onPick={(result) => {
					onSelect(result);
					setQuery("");
				}}
				badge={(result) =>
					seenMediaIds?.has(result.id) && <SeenBadge type={result.type} />
				}
			/>
		</PickerModal>
	);
}
