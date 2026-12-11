import { Link } from "@/components/ui/link";
import { dbPublic } from "@/server/db/client";
import { MediaFilterGrid } from "@/components/media/media-grids/media-filter-grid/media-filter-grid";
import { MediaTypeSwitcher } from "@/components/media/media-pages/media-type-switcher/media-type-switcher";
import { toMediaCardRecord, toMediaRecord } from "@/components/media/types";
import { EnrichmentStatus, Prisma } from "@prisma/client";
import { type MediaKind, mediaKindWhere } from "@/lib/media-kind";
import styles from "./media-type-list-page.module.sass";

type Props = {
	title: string;
	type: MediaKind;
	// The type-specific relation to load (e.g. { movie: true }); review is always included for RatedTierGrid's tiers.
	include: Prisma.MediaInclude;
	// Link to this type's flat, recency-sorted sibling (RecentMediaListPage) — omitted for types that don't have one yet.
	recentHref?: string;
	// Sibling types under the same navbar group (e.g. movies/tv/shorts under "Media") — omitted for a type with no siblings (games).
	switcher?: { href: string; label: string }[];
};

// Shared by every per-type page: fetch every DONE media row of one type, rate-tier them. Pages only differ in title/type/include.
export async function MediaTypeListPage({
	title,
	type,
	include,
	recentHref,
	switcher,
}: Props) {
	// dbPublic (not db) — soft-deleted media is excluded automatically.
	const rawList = await dbPublic.media.findMany({
		where: { enrichmentStatus: EnrichmentStatus.DONE, ...mediaKindWhere(type) },
		include: {
			...include,
			review: true,
			// For MediaFilterPopover's genre filter.
			mediaGenres: { include: { genre: true } },
		},
		// Without this, Postgres row order can shift between requests (e.g. an UPDATE moving a row). RatedTierGrid's stable sort-by-rating preserves arrival order within a tier, so pinning it here keeps ties from reshuffling.
		orderBy: { id: "asc" },
	});
	const media = rawList.map((raw) => toMediaCardRecord(toMediaRecord(raw)));

	return (
		<div className={styles.wrapper}>
			{switcher && <MediaTypeSwitcher items={switcher} />}
			<MediaFilterGrid media={media} showRating={false} showTitle={false} />
		</div>
	);
}
