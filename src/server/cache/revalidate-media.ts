import { revalidatePath, updateTag } from "next/cache";
import { type MediaKind, mediaTypeOf } from "@/lib/media-kind";
import { MediaType } from "@prisma/client";
import { mediaCacheTag } from "./media-cache-tag";

// Shorts are stored as MOVIE, so a stored type alone can't tell them apart: movies refresh both catalogs.
const CATALOG_PATHS: Record<MediaType, string[]> = {
	MOVIE: ["/movies", "/movies/recent", "/shorts"],
	TVSHOW: ["/tv"],
	MANGA: ["/manga"],
	COMIC: ["/comics"],
	GAME: ["/games"],
	BOOK: ["/books"],
};

// Scoped to just the surfaces a media item can appear on — revalidatePath("/", "layout") would purge the whole site's ISR cache and blew through Vercel's write quota.
export function revalidateMediaPaths(mediaId: number, type: MediaKind) {
	revalidatePath(`/media/${mediaId}`);
	for (const path of CATALOG_PATHS[mediaTypeOf(type)]) revalidatePath(path);
	revalidatePath("/");
	revalidatePath("/reviews");
	// Refreshes the unstable_cache-wrapped media queries sharing this tag; updateTag (not revalidateTag) so the editing admin sees the change immediately.
	updateTag(mediaCacheTag(mediaId));
}
