import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PersonalMediaPage } from "@/components/account/personal-media-page/personal-media-page";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.watchlist.title };
}

export default function Watchlist() {
	return <PersonalMediaPage kind="watchlist" />;
}
