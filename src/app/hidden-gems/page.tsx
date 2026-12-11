import type { Metadata } from "next";
import { Gem } from "lucide-react";
import { loadAllHiddenGems } from "@/components/home/lens-section/lens-query";
import { LazyMediaGrid } from "@/components/media/media-grids/lazy-media-grid/lazy-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import styles from "./hidden-gems.module.sass";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.home.lens.gems,
		description: dict.home.lens.gemsSubtitle,
		alternates: { canonical: "/hidden-gems" },
	};
}

// The full list behind the home page's "Hidden gems" row.
export default async function HiddenGemsPage() {
	const [media, dict] = await Promise.all([
		loadAllHiddenGems(),
		getDictionary(),
	]);

	return (
		<div className={styles.wrapper}>
			<div className={styles.header}>
				<div>
					<h1 className={styles.title}>
						<Gem size={20} className={styles.title_icon} />
						{dict.home.lens.gems}
					</h1>
					<p className={styles.subtitle}>{dict.home.lens.gemsSubtitle}</p>
				</div>
				<span className={styles.count}>
					{dict.stats.titleCount(media.length)}
				</span>
			</div>
			{media.length === 0 ? (
				<p className={styles.empty}>{dict.lists.emptyMedia}</p>
			) : (
				<MediaCardDisplayProvider showTitle={false}>
					<LazyMediaGrid items={media} />
				</MediaCardDisplayProvider>
			)}
		</div>
	);
}
