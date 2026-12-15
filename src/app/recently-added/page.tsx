import type { Metadata } from "next";
import { History } from "lucide-react";
import { loadAllRecentlyAdded } from "@/components/home/recent-rows/recent-query";
import {
	BY_WATCHED_DATE,
	HomeRowPage,
} from "@/components/home/home-row-page/home-row-page";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.home.recentlyAdded,
		description: dict.home.subtitles.recentlyAdded,
		alternates: { canonical: "/recently-added" },
	};
}

// The full list behind the home page's "Recently added" row.
export default async function RecentlyAddedPage() {
	const [media, dict] = await Promise.all([
		loadAllRecentlyAdded(),
		getDictionary(),
	]);
	return (
		<HomeRowPage
			icon={History}
			title={dict.home.recentlyAdded}
			subtitle={dict.home.subtitles.recentlyAdded}
			media={media}
			groupBy={BY_WATCHED_DATE}
		/>
	);
}
