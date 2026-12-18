import { notFound } from "next/navigation";
import { db } from "@/server/db/client";
import { FilteredMediaPage } from "@/components/media/media-pages/filtered-media-page/filtered-media-page";
import { WORLD_MAP_COUNTRIES } from "@/components/stats/world-map/world-map-paths.generated";
import { countryFlagEmoji } from "@/lib/country-flag";
import styles from "./country-media-list-page.module.sass";

export const COUNTRY_NAME_BY_CODE = new Map(
	WORLD_MAP_COUNTRIES.map((c) => [c.code, c.name]),
);

type Props = {
	code: string;
};

// Country of origin's own filtered catalog view — reached by clicking a
// country on the stats page's world map, or its top-countries list.
export async function CountryMediaListPage({ code }: Props) {
	const country = await db.country.findUnique({
		where: { countryCode2: code.toUpperCase() },
	});
	if (!country) notFound();
	const name =
		COUNTRY_NAME_BY_CODE.get(country.countryCode2) ?? country.countryCode2;

	return (
		<FilteredMediaPage
			title={
				<>
					<span className={styles.flag}>
						{countryFlagEmoji(country.countryCode2)}
					</span>
					{name}
				</>
			}
			where={{ countryId: country.id }}
		/>
	);
}
