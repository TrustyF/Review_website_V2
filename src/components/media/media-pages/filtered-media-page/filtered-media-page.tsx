import type { ReactNode } from "react";
import { EnrichmentStatus, type Prisma } from "@prisma/client";
import { dbPublic } from "@/server/db/client";
import { toMediaCardRecord, toMediaRecord } from "@/components/media/types";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./filtered-media-page.module.sass";

// One-filter catalog view (a country, a genre): header with count, then a bare poster grid.
export async function FilteredMediaPage({
	title,
	where,
}: {
	title: ReactNode;
	where: Prisma.MediaWhereInput;
}) {
	const [rawList, dict] = await Promise.all([
		dbPublic.media.findMany({
			where: { enrichmentStatus: EnrichmentStatus.DONE, ...where },
			include: {
				movie: true,
				tvShow: true,
				manga: true,
				comic: true,
				game: true,
				book: true,
				review: true,
				mediaGenres: { include: { genre: true } },
			},
			orderBy: { id: "asc" },
		}),
		getDictionary(),
	]);
	const media = rawList.map((raw) => toMediaCardRecord(toMediaRecord(raw)));

	return (
		<div className={styles.wrapper}>
			<PageHeader title={title} count={dict.stats.titleCount(media.length)} />
			{media.length === 0 ? (
				<p className={styles.empty}>{dict.lists.emptyMedia}</p>
			) : (
				<MediaCardDisplayProvider showTitle={false} showRating={false}>
					<LazyMediaGrid items={media} />
				</MediaCardDisplayProvider>
			)}
		</div>
	);
}
