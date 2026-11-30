import type { CSSProperties } from "react";
import Image from "next/image";
import { LayoutGrid } from "lucide-react";
import { db } from "@/server/db/client";
import { toPosterSrc } from "@/server/resolvers/asset-paths";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { Link } from "@/components/ui/link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import sectionStyles from "@/components/home/home-section.module.sass";
import styles from "./featured-lists-section.module.sass";

const FEATURED_LISTS_COUNT = 4;
const NEW_LIST_DAYS = 14;
const COLLAGE_POSTERS = 3;

// Public lists created in the last NEW_LIST_DAYS (same targetUserId: null scope as /lists); hidden when there are none.
export async function FeaturedListsSection() {
	const since = new Date();
	since.setDate(since.getDate() - NEW_LIST_DAYS);
	const [lists, dict, locale] = await Promise.all([
		db.list.findMany({
			where: {
				targetUserId: null,
				items: { some: {} },
				createDate: { gte: since },
			},
			include: {
				_count: { select: { items: true } },
				items: {
					where: { media: { isDeleted: false, isAdult: false } },
					orderBy: { rank: "asc" },
					take: COLLAGE_POSTERS,
					select: { media: { select: { id: true, posterPath: true } } },
				},
			},
			orderBy: { createDate: "desc" },
			take: FEATURED_LISTS_COUNT,
		}),
		getDictionary(),
		getLocale(),
	]);
	if (lists.length === 0) return null;

	return (
		<section className={sectionStyles.wrapper}>
			<HomeSectionHeader
				icon={LayoutGrid}
				title={dict.home.newLists}
				subtitle={dict.home.subtitles.newLists}
				seeAll={{ href: "/lists", label: dict.home.seeAll }}
			/>
			<div className={`${sectionStyles.body} ${styles.grid}`}>
				{lists.map((list) => {
					// Falls back to English when untranslated, like ListsOverviewPage.
					const title =
						locale === "fr" ? (list.titleFr ?? list.title) : list.title;
					const count = list._count.items;
					// Too few posters to fan out: the plain thumbnail card reads better.
					if (list.items.length < 2) {
						return (
							<ListPreviewCard
								key={list.id}
								id={list.id}
								title={title}
								description={null}
								thumbnail={list.thumbnail}
								itemCount={count}
							/>
						);
					}
					return (
						<Link
							key={list.id}
							href={`/lists/${list.id}`}
							className={styles.card}>
							<div className={styles.collage} data-count={list.items.length}>
								{list.items.map(({ media }, i) => (
									<Image
										key={media.id}
										src={toPosterSrc(media.id, media.posterPath)}
										alt=""
										width={200}
										height={300}
										className={styles.poster}
										style={{ "--i": i } as CSSProperties}
									/>
								))}
							</div>
							<div className={styles.title}>{title}</div>
							<div className={styles.count}>{dict.stats.titleCount(count)}</div>
						</Link>
					);
				})}
			</div>
		</section>
	);
}
