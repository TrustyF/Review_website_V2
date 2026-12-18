import type { Metadata } from "next";
import { ChartNoAxesCombined } from "lucide-react";
import { getStats } from "@/components/stats/stats-actions";
import { StatsPageClient } from "@/components/stats/stats-page-client";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./stats.module.sass";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.stats.title,
		description:
			"Arthur Sirjacobs' viewing/reading stats — ratings breakdown, top genres, countries and people across every review.",
		alternates: { canonical: "/stats" },
	};
}

export default async function StatsPage() {
	const [stats, dict] = await Promise.all([getStats(), getDictionary()]);

	return (
		<div className={styles.wrapper}>
			<PageHeader icon={ChartNoAxesCombined} title={dict.stats.title} />
			<StatsPageClient initialStats={stats} />
		</div>
	);
}
