"use client";
import {
	ReactNode,
	Suspense,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowDownAZ, Calendar, Clock, Star } from "lucide-react";
import type { MediaKind } from "@/lib/media-kind";
import { MediaCardRecord } from "@/components/media/types";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { MediaGridControls } from "@/components/media/media-grids/media-grid-controls/media-grid-controls";
import { MediaFilterPopover } from "@/components/media/media-grids/media-filter/media-filter-popover";
import { SortPopover } from "@/components/media/media-grids/media-sort/media-sort-popover";
import { useMediaFilter } from "@/components/media/media-grids/media-filter/use-media-filter";
import {
	applyMediaFilterToSearchParams,
	FILTER_DEBOUNCE_MS,
	mediaFilterFromSearchParams,
	MediaFilterState,
} from "@/components/media/media-grids/media-filter/media-filter";
import {
	MEDIA_TYPE_LABEL_KEY,
	MEDIA_TYPE_ORDER,
} from "@/components/stats/stats-types";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./personal-media-grid.module.sass";

// "added" keeps the server's order (newest added/seen first).
type PersonalSort = "added" | "rating" | "releaseDate" | "title";
const SORTS: PersonalSort[] = ["added", "rating", "releaseDate", "title"];

function sortMedia<T extends MediaCardRecord>(
	media: T[],
	sort: PersonalSort,
): T[] {
	if (sort === "added") return media;
	const sorted = [...media];
	if (sort === "title")
		return sorted.sort((a, b) => a.title.localeCompare(b.title));
	// Missing values sort last.
	const value = (m: T) =>
		sort === "rating"
			? (m.review?.rating ?? null)
			: (m.releaseDate?.getTime() ?? null);
	return sorted.sort((a, b) => {
		const va = value(a);
		const vb = value(b);
		if (va === null) return vb === null ? 0 : 1;
		if (vb === null) return -1;
		return vb - va;
	});
}

type Props<T extends MediaCardRecord> = {
	// Newest added (watchlist) or seen first.
	media: T[];
	// "Date added" or "Date seen", for the default sort.
	addedLabel: string;
	renderOverlay?: ((item: MediaCardRecord) => ReactNode) | undefined;
};

// useSearchParams needs its own Suspense boundary (see media-filter-grid.tsx).
export function PersonalMediaGrid<T extends MediaCardRecord>(props: Props<T>) {
	return (
		<Suspense fallback={null}>
			<PersonalMediaGridInner {...props} />
		</Suspense>
	);
}

// The watchlist and Seen pages: type tabs, sort and filter over one person's flat list. State lives in the URL like the catalog's.
function PersonalMediaGridInner<T extends MediaCardRecord>({
	media,
	addedLabel,
	renderOverlay,
}: Props<T>) {
	const dict = useDictionary();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const types = useMemo(() => {
		const present = new Set(media.map((m) => m.type));
		return MEDIA_TYPE_ORDER.filter((t) => present.has(t));
	}, [media]);

	const [type, setType] = useState<MediaKind | null>(() => {
		const raw = searchParams.get("type");
		return types.find((t) => t === raw) ?? null;
	});
	const [sort, setSort] = useState<PersonalSort>(() => {
		const raw = searchParams.get("sort");
		return SORTS.find((s) => s === raw) ?? "added";
	});

	const ofType = useMemo(
		() => (type ? media.filter((m) => m.type === type) : media),
		[media, type],
	);
	const { filter, setFilter, filteredMedia } = useMediaFilter(ofType, () =>
		mediaFilterFromSearchParams(searchParams),
	);
	const visible = useMemo(
		() => sortMedia(filteredMedia, sort),
		[filteredMedia, sort],
	);

	const writeTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(
		undefined,
	);
	useEffect(() => () => clearTimeout(writeTimeout.current), []);

	// replaceState, not router.replace: no server round trip (same as MediaFilterGrid).
	function writeUrl(
		nextFilter: MediaFilterState,
		nextSort: PersonalSort,
		nextType: MediaKind | null,
	) {
		const params = new URLSearchParams(window.location.search);
		applyMediaFilterToSearchParams(nextFilter, params);
		if (nextSort === "added") params.delete("sort");
		else params.set("sort", nextSort);
		if (nextType) params.set("type", nextType);
		else params.delete("type");
		const query = params.toString();
		window.history.replaceState(
			null,
			"",
			query ? `${pathname}?${query}` : pathname,
		);
	}

	function handleFilterChange(next: MediaFilterState) {
		setFilter(next);
		clearTimeout(writeTimeout.current);
		writeTimeout.current = setTimeout(
			() => writeUrl(next, sort, type),
			FILTER_DEBOUNCE_MS,
		);
	}

	function handleSortChange(next: PersonalSort) {
		setSort(next);
		writeUrl(filter, next, type);
	}

	function handleTypeChange(next: MediaKind | null) {
		setType(next);
		writeUrl(filter, sort, next);
	}

	const sortOptions = [
		{ value: "added" as const, label: addedLabel, icon: <Clock size={14} /> },
		{
			value: "rating" as const,
			label: dict.media.sort.rating,
			icon: <Star size={14} />,
		},
		{
			value: "releaseDate" as const,
			label: dict.media.sort.releaseDate,
			icon: <Calendar size={14} />,
		},
		{
			value: "title" as const,
			label: dict.media.sort.title,
			icon: <ArrowDownAZ size={14} />,
		},
	];

	return (
		<div className={styles.wrapper}>
			<div className={styles.toolbar}>
				{types.length > 1 ? (
					<div className={styles.types} role="group">
						<Clickable
							className={styles.type_tab}
							aria-pressed={type === null}
							onClick={() => handleTypeChange(null)}>
							{dict.media.filter.allTypes} ({media.length})
						</Clickable>
						{types.map((t) => (
							<Clickable
								key={t}
								className={styles.type_tab}
								aria-pressed={type === t}
								onClick={() => handleTypeChange(t)}>
								{dict.nav.search.typeLabels[MEDIA_TYPE_LABEL_KEY[t]]} (
								{media.filter((m) => m.type === t).length})
							</Clickable>
						))}
					</div>
				) : (
					<span />
				)}
				<MediaGridControls>
					<SortPopover
						sort={sort}
						onChange={handleSortChange}
						options={sortOptions}
						defaultValue="added"
					/>
					<MediaFilterPopover
						media={ofType}
						filter={filter}
						onChange={handleFilterChange}
						allowHideSeen={false}
					/>
				</MediaGridControls>
			</div>
			{visible.length === 0 ? (
				<p className={styles.empty}>{dict.media.filter.noMatches}</p>
			) : (
				<LazyMediaGrid items={visible} renderOverlay={renderOverlay} />
			)}
		</div>
	);
}
