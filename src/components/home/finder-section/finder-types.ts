// Shared by the server query and the client panel; no server imports here.
export type FinderType = "MOVIE" | "TVSHOW" | "GAME" | "MANGA";

export type FinderItem = {
	id: number;
	title: string;
	titleFr: string | null;
	posterSrc: string;
};

export type FinderStack = {
	type: FinderType;
	items: FinderItem[];
};

const CATALOG_HREF: Record<FinderType, string> = {
	MOVIE: "/movies",
	TVSHOW: "/tv",
	GAME: "/games",
	MANGA: "/manga",
};

// Out of 10. Picks need at least this; the catalog link filters by it too.
export const FINDER_MIN_RATING = 7;

export function finderCatalogHref(stack: FinderStack): string {
	return `${CATALOG_HREF[stack.type]}?minRating=${FINDER_MIN_RATING}`;
}
