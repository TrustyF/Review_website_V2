import type { Metadata } from "next";
import { ExplorePage } from "@/components/explore/explore-page";
import {
	parseEffort,
	parseMood,
	parseTime,
} from "@/components/explore/explore-moods";
import { parseLikedId } from "@/components/explore/explore-like";
import { getDictionary } from "@/lib/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return {
		title: dict.explore.metaTitle,
		description:
			"Pick a mood, how much time you have and how much effort you want, or start from a movie you like, and get a few movie suggestions from Arthur Sirjacobs' ratings.",
		alternates: { canonical: "/explore" },
	};
}

function first(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}

export default async function Explore({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const { mood, time, effort, like } = await searchParams;
	return (
		<ExplorePage
			choice={{
				mood: parseMood(first(mood)),
				time: parseTime(first(time)),
				effort: parseEffort(first(effort)),
			}}
			likedId={parseLikedId(first(like))}
		/>
	);
}
