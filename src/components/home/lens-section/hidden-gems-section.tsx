import { Gem } from "lucide-react";
import { HomeMediaRow } from "@/components/home/home-media-row";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { LensRowData } from "./lens-types";

// Fixed "Hidden gems" row, split out of the lens rotation.
export async function HiddenGemsSection({
	row,
}: {
	row: Promise<LensRowData | null>;
}) {
	const [data, dict] = await Promise.all([row, getDictionary()]);
	if (!data) return null;
	const t = dict.home.lens;
	return (
		<HomeMediaRow
			icon={Gem}
			title={t.gems}
			subtitle={t.gemsSubtitle}
			items={data.items}
			seeAll={{ href: "/hidden-gems", label: dict.home.seeAll }}
			titleHref="/hidden-gems"
		/>
	);
}
