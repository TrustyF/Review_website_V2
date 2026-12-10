import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { SeenPage } from "@/components/watched/seen-page/seen-page";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.seen.title };
}

export default function Seen() {
	return <SeenPage />;
}
