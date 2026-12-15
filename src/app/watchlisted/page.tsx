import type { Metadata } from "next";
import { CalendarPlus } from "lucide-react";
import { WatchlistIcon } from "@/components/icons/watchlist-icon";
import { loadAdminWatchlist } from "@/components/home/recent-rows/recent-query";
import { HomeRowPage } from "@/components/home/home-row-page/home-row-page";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.watchlist.title,
		description: dict.home.subtitles.myWatchlist,
		alternates: { canonical: "/watchlisted" },
	};
}

// The full list behind the home page's admin watchlist row (the visitor's own is /watchlist).
// Grouped by the year each title was added.
export default async function WatchlistedPage() {
	const [{ media, addedAt }, dict] = await Promise.all([
		loadAdminWatchlist(),
		getDictionary(),
	]);
	return (
		<HomeRowPage
			icon={WatchlistIcon}
			title={dict.watchlist.title}
			subtitle={dict.home.subtitles.myWatchlist}
			media={media}
			groupBy={{
				icon: <CalendarPlus size={17} />,
				dateOf: (m) => addedAt.get(m.id) ?? null,
			}}
		/>
	);
}
