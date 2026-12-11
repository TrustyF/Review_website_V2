import type { MediaType, MovieFormat, Prisma } from "@prisma/client";

// The site's catalogs: every MediaType, plus shorts, which are stored as MOVIE + Movie.format SHORT.
export type MediaKind = MediaType | "SHORT";

export const MEDIA_KINDS: MediaKind[] = [
	"MOVIE",
	"SHORT",
	"TVSHOW",
	"MANGA",
	"COMIC",
	"GAME",
	"BOOK",
];

export function isMediaKind(value: unknown): value is MediaKind {
	return MEDIA_KINDS.includes(value as MediaKind);
}

export function mediaKindOf(
	type: MediaType,
	format: MovieFormat | null | undefined,
): MediaKind {
	return type === "MOVIE" && format === "SHORT" ? "SHORT" : type;
}

// The stored type behind a kind.
export function mediaTypeOf(kind: MediaKind): MediaType {
	return kind === "SHORT" ? "MOVIE" : kind;
}

const SHORT_WHERE: Prisma.MediaWhereInput = {
	type: "MOVIE",
	movie: { format: "SHORT" },
};
// Unclassified (null) formats count as movies; NOT would drop them. Keyed on `movie` so callers can spread it next to their own OR/AND.
const NOT_SHORT_WHERE: Prisma.MediaWhereInput = {
	type: "MOVIE",
	movie: { OR: [{ format: null }, { format: { not: "SHORT" } }] },
};

// Media filter for one kind; MOVIE excludes shorts, as the old type split did.
export function mediaKindWhere(kind: MediaKind): Prisma.MediaWhereInput {
	if (kind === "SHORT") return SHORT_WHERE;
	if (kind === "MOVIE") return NOT_SHORT_WHERE;
	return { type: kind };
}
