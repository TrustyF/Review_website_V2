import type { ComponentType, ReactNode } from "react";
import type { MediaCardRecord } from "@/components/media/types";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { GroupedMediaGrid } from "@/components/media/media-grids/grouped-media-grid/grouped-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { groupByYear } from "@/components/media/media-grids/media-sort/media-sort";
import { MediaSortIcon } from "@/components/media/media-grids/media-sort/media-sort-icon";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import styles from "./home-row-page.module.sass";

// Year sections by any date, like the catalog pages' date sorts.
export type YearGrouping = {
	// Shown before each year in its header.
	icon: ReactNode;
	dateOf: (media: MediaCardRecord) => Date | null;
};

export const BY_WATCHED_DATE: YearGrouping = {
	icon: <MediaSortIcon option="watchedDate" size={17} />,
	dateOf: (media) => media.watchedDate,
};

export const BY_RELEASE_DATE: YearGrouping = {
	icon: <MediaSortIcon option="releaseDate" size={17} />,
	dateOf: (media) => media.releaseDate,
};

type Props = {
	icon: ComponentType<{ size?: number; className?: string | undefined }>;
	title: string;
	subtitle: string;
	media: MediaCardRecord[];
	// Omitted: one flat grid in the given order.
	groupBy?: YearGrouping;
};

// The full list behind a home row's "See all" (/hidden-gems, /recently-added, /watchlisted...).
export async function HomeRowPage({
	icon: Icon,
	title,
	subtitle,
	media,
	groupBy,
}: Props) {
	const dict = await getDictionary();
	return (
		<div className={styles.wrapper}>
			<div className={styles.header}>
				<div>
					<h1 className={styles.title}>
						<Icon size={20} className={styles.title_icon} />
						{title}
					</h1>
					<p className={styles.subtitle}>{subtitle}</p>
				</div>
				<span className={styles.count}>
					{dict.stats.titleCount(media.length)}
				</span>
			</div>
			{media.length === 0 ? (
				<p className={styles.empty}>{dict.lists.emptyMedia}</p>
			) : (
				<MediaCardDisplayProvider showTitle={false}>
					{groupBy ? (
						<GroupedMediaGrid
							groups={groupByYear(media, groupBy.dateOf).map(
								({ year, items }) => ({
									key: year === null ? "unknown" : String(year),
									label: (
										<>
											{groupBy.icon}
											{year ?? dict.media.unknownYear}
										</>
									),
									items,
								}),
							)}
						/>
					) : (
						<LazyMediaGrid items={media} />
					)}
				</MediaCardDisplayProvider>
			)}
		</div>
	);
}
