import { Sparkles } from "lucide-react";
import { EnrichmentStatus, Prisma } from "@prisma/client";
import { dbPublic } from "@/server/db/client";
import { toMediaCardRecord, toMediaRecord } from "@/components/media/types";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { HomeMediaRow } from "@/components/home/home-media-row";
import { sample } from "@/components/home/home-rotation";
import styles from "./for-you-section.module.sass";

const COUNT = 6;
// Out of 10; what counts as one of "my favorites".
const FAVORITE_RATING = 8;

const FAVORITES: Prisma.MediaWhereInput = {
	enrichmentStatus: EnrichmentStatus.DONE,
	isAdult: false,
	review: { rating: { gte: FAVORITE_RATING } },
};

// For a signed-in visitor: how many of my favorites they've marked watched, and a few they haven't touched.
export async function ForYouSection({ userId }: { userId: string }) {
	const [total, seen, candidates, dict] = await Promise.all([
		dbPublic.media.count({ where: FAVORITES }),
		dbPublic.media.count({
			where: { ...FAVORITES, watchedItems: { some: { userId } } },
		}),
		dbPublic.media.findMany({
			where: {
				...FAVORITES,
				watchedItems: { none: { userId } },
				watchlistItems: { none: { userId } },
			},
			select: { id: true },
		}),
		getDictionary(),
	]);
	if (candidates.length === 0) return null;

	const ids = sample(
		candidates.map((c) => c.id),
		COUNT,
	);
	const raw = await dbPublic.media.findMany({
		where: { id: { in: ids } },
		include: {
			movie: true,
			tvShow: true,
			manga: true,
			comic: true,
			game: true,
			book: true,
			review: true,
		},
	});
	const byId = new Map(raw.map((m) => [m.id, m]));
	const items = ids.flatMap((id) => {
		const m = byId.get(id);
		return m ? [toMediaCardRecord(toMediaRecord(m))] : [];
	});

	return (
		<HomeMediaRow
			icon={Sparkles}
			title={dict.home.forYou}
			subtitle={dict.home.subtitles.forYou}
			items={items}
			intro={
				seen > 0 && (
					<div className={styles.progress}>
						<span className={styles.progress_text}>
							{dict.home.favoritesSeen(seen, total)}
						</span>
						<span className={styles.bar}>
							<span
								className={styles.bar_fill}
								style={{ width: `${(seen / total) * 100}%` }}
							/>
						</span>
					</div>
				)
			}
		/>
	);
}
