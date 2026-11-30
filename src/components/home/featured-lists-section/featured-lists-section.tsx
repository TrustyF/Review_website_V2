import type { CSSProperties } from "react";
import Image from "next/image";
import { LayoutGrid } from "lucide-react";
import { db } from "@/server/db/client";
import { toPosterSrc } from "@/server/resolvers/asset-paths";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { Link } from "@/components/ui/link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { sample } from "@/components/home/home-rotation";
import sectionStyles from "@/components/home/home-section.module.sass";
import styles from "./featured-lists-section.module.sass";

// Side by side in one row, so the section is as tall as the poster rows around it.
const FEATURED_LISTS_COUNT = 3;
const STACK_POSTERS = 4;
// How much smaller each poster is than the one before it.
const STACK_SHRINK = 0.06;

type StackItem = { media: { id: number; posterPath: string | null } };

// List order left to right, the first full size and each next one a step smaller.
function stacked(items: StackItem[]) {
	return items.map((item, i) => ({
		...item,
		distance: i,
		scale: 1 - i * STACK_SHRINK,
	}));
}

// A few random public lists (same targetUserId: null scope as /lists), each as an overlapping poster stack; hidden when there are none.
export async function FeaturedListsSection() {
	const candidates = await db.list.findMany({
		where: { targetUserId: null, items: { some: {} } },
		select: { id: true },
	});
	const ids = sample(
		candidates.map((l) => l.id),
		FEATURED_LISTS_COUNT,
	);
	if (ids.length === 0) return null;
	const [lists, dict, locale] = await Promise.all([
		db.list.findMany({
			where: { id: { in: ids } },
			include: {
				items: {
					where: { media: { isDeleted: false, isAdult: false } },
					orderBy: { rank: "asc" },
					take: STACK_POSTERS,
					select: { media: { select: { id: true, posterPath: true } } },
				},
			},
			orderBy: { createDate: "desc" },
		}),
		getDictionary(),
		getLocale(),
	]);
	const shown = lists.filter((list) => list.items.length > 0);
	if (shown.length === 0) return null;

	return (
		<section className={sectionStyles.wrapper}>
			<HomeSectionHeader
				icon={LayoutGrid}
				title={dict.home.lists}
				subtitle={dict.home.subtitles.lists}
				seeAll={{ href: "/lists", label: dict.home.seeAll }}
			/>
			<div className={`${sectionStyles.body} ${styles.grid}`}>
				{shown.map((list) => {
					// Falls back to English when untranslated, like ListsOverviewPage.
					const title =
						locale === "fr" ? (list.titleFr ?? list.title) : list.title;
					const description =
						locale === "fr"
							? (list.descriptionFr ?? list.description)
							: list.description;
					const posters = stacked(list.items);
					return (
						<Link
							key={list.id}
							href={`/lists/${list.id}`}
							className={styles.list}>
							<div className={styles.stack}>
								{posters.map(({ media, distance, scale }) => (
									<Image
										key={media.id}
										src={toPosterSrc(media.id, media.posterPath)}
										alt=""
										width={200}
										height={300}
										className={styles.poster}
										style={
											{ "--d": distance, "--scale": scale } as CSSProperties
										}
									/>
								))}
							</div>
							<div className={styles.title}>{title}</div>
							{description && (
								<div className={styles.description}>{description}</div>
							)}
						</Link>
					);
				})}
			</div>
		</section>
	);
}
