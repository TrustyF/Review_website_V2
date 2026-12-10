"use client";
import { useEffect, useMemo, useState } from "react";
import { MediaCardRecord } from "@/components/media/types";
import {
	EMPTY_MEDIA_FILTER,
	FILTER_DEBOUNCE_MS,
	matchesMediaFilter,
	MediaFilterState,
} from "@/components/media/media-grids/media-filter/media-filter";
import { useWatched } from "@/components/watched/watched-context";

// Owns filter state and the live/debounced split: `filter` updates immediately so the slider tracks the pointer, `filteredMedia` lags by FILTER_DEBOUNCE_MS to avoid re-filtering on every tick.
// `initialFilter` may be a lazy initializer (as accepted by useState), letting callers seed it from the URL without recomputing it on every render. Generic so full MediaRecords come back out of filteredMedia.
export function useMediaFilter<T extends MediaCardRecord>(
	media: T[],
	initialFilter:
		| MediaFilterState
		| (() => MediaFilterState) = EMPTY_MEDIA_FILTER,
) {
	const [filter, setFilter] = useState<MediaFilterState>(initialFilter);
	const { watchedIds } = useWatched();

	const [debouncedFilter, setDebouncedFilter] = useState(filter);
	useEffect(() => {
		const handle = setTimeout(
			() => setDebouncedFilter(filter),
			FILTER_DEBOUNCE_MS,
		);
		return () => clearTimeout(handle);
	}, [filter]);

	const filteredMedia = useMemo(
		() =>
			media.filter((item) =>
				matchesMediaFilter(item, debouncedFilter, watchedIds),
			),
		[media, debouncedFilter, watchedIds],
	);

	return { filter, setFilter, filteredMedia };
}
