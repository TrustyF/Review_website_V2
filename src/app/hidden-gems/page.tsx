import type { Metadata } from "next";
import { Gem } from "lucide-react";
import { loadAllHiddenGems } from "@/components/home/lens-section/lens-query";
import { HomeRowPage } from "@/components/home/home-row-page/home-row-page";
import { getDictionary } from "@/lib/i18n/get-dictionary";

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
		<HomeRowPage
			icon={Gem}
			title={dict.home.lens.gems}
			subtitle={dict.home.lens.gemsSubtitle}
			media={media}
		/>
	);
}
