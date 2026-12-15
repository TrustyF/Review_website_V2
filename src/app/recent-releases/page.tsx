import type { Metadata } from "next";
import { Clapperboard } from "lucide-react";
import { loadAllRecentReleases } from "@/components/home/recent-rows/recent-query";
import {
	BY_RELEASE_DATE,
	HomeRowPage,
} from "@/components/home/home-row-page/home-row-page";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.home.recentReleases,
		description: dict.home.subtitles.recentReleasesPage,
		alternates: { canonical: "/recent-releases" },
	};
}

// The full list behind the home page's "Recent releases" row.
export default async function RecentReleasesPage() {
	const [media, dict] = await Promise.all([
		loadAllRecentReleases(),
		getDictionary(),
	]);
	return (
		<HomeRowPage
			icon={Clapperboard}
			title={dict.home.recentReleases}
			subtitle={dict.home.subtitles.recentReleasesPage}
			media={media}
			groupBy={BY_RELEASE_DATE}
		/>
	);
}
