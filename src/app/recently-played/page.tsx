import type { Metadata } from "next";
import { GamepadDirectional } from "lucide-react";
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
		title: dict.mediaVerb.recentlyLabel.GAME,
		description: dict.home.subtitles.recentlyPlayed,
		alternates: { canonical: "/recently-played" },
	};
}

// The full list behind the home page's "Recently played" row.
export default async function RecentlyPlayedPage() {
	const [media, dict] = await Promise.all([
		loadAllRecentlyAdded(RECENT_MEDIA_GROUPS.GAME),
		getDictionary(),
	]);
	return (
		<HomeRowPage
			icon={GamepadDirectional}
			title={dict.mediaVerb.recentlyLabel.GAME}
			subtitle={dict.home.subtitles.recentlyPlayed}
			media={media}
			groupBy={BY_WATCHED_DATE}
		/>
	);
}
