import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { loadAllRecentlyAdded } from "@/components/home/recent-rows/recent-query";
import { RECENT_MEDIA_GROUPS } from "@/components/home/recent-media/recent-media-groups";
import {
	BY_WATCHED_DATE,
	HomeRowPage,
} from "@/components/home/home-row-page/home-row-page";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.mediaVerb.recentlyLabel.BOOK,
		description: dict.home.subtitles.recentlyRead,
		alternates: { canonical: "/recently-read" },
	};
}

// The full list behind the home page's "Recently read" row.
export default async function RecentlyReadPage() {
	const [media, dict] = await Promise.all([
		loadAllRecentlyAdded(RECENT_MEDIA_GROUPS.READING),
		getDictionary(),
	]);
	return (
		<HomeRowPage
			icon={BookOpen}
			title={dict.mediaVerb.recentlyLabel.BOOK}
			subtitle={dict.home.subtitles.recentlyRead}
			media={media}
			groupBy={BY_WATCHED_DATE}
		/>
	);
}
