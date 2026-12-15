import { MediaCardRecord } from "@/components/media/types";

// "rating" isn't a real sort — it means "use RatedTierGrid's grouped-by-tier view". The other two group by year, newest-first.
export type MediaSortOption = "rating" | "releaseDate" | "watchedDate";

// Excludes "rating", which groupMediaByYear has no meaningful year for.
export type MediaDateSortOption = Exclude<MediaSortOption, "rating">;

export const SORT_OPTIONS: { value: MediaSortOption; label: string }[] = [
	{ value: "rating", label: "Rating" },
	{ value: "releaseDate", label: "Release date" },
	{ value: "watchedDate", label: "Watch date" },
];

function dateFor(
	media: MediaCardRecord,
	option: MediaDateSortOption,
): Date | null {
	if (option === "releaseDate") return media.releaseDate;
	return media.watchedDate;
}

export type MediaYearGroup<T = MediaCardRecord> = {
	year: number | null;
	items: T[];
};

// Buckets items by calendar year of dateOf, newest first, newest-first within each year too.
// Items without a date get their own group at the end rather than being dropped.
export function groupByYear<T>(
	items: T[],
	dateOf: (item: T) => Date | null,
): MediaYearGroup<T>[] {
	const sorted = [...items].sort((a, b) => {
		const dateA = dateOf(a);
		const dateB = dateOf(b);
		if (dateA === null && dateB === null) return 0;
		if (dateA === null) return 1;
		if (dateB === null) return -1;
		return dateB.getTime() - dateA.getTime();
	});

	const years = new Map<number | null, T[]>();
	for (const item of sorted) {
		const year = dateOf(item)?.getFullYear() ?? null;
		const bucket = years.get(year);
		if (bucket) bucket.push(item);
		else years.set(year, [item]);
	}
	// Map keeps insertion order, which is already newest-first with null last.
	return [...years.entries()].map(([year, items]) => ({ year, items }));
}

export function groupMediaByYear(
	media: MediaCardRecord[],
	option: MediaDateSortOption,
): MediaYearGroup[] {
	return groupByYear(media, (item) => dateFor(item, option));
}
