import { Award } from "lucide-react";
import { db } from "@/server/db/client";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import homeStyles from "@/components/home/home-section.module.sass";
import { loadFinderStacks } from "./finder-query";
import { FinderPanel } from "./finder-panel";
import { FeaturedListRow } from "./featured-list-row";
import { HomeHighlightGear } from "./home-highlight-gear";
import { loadListHighlight } from "./list-highlight-query";

// "Let's get you started" stacks by default; an admin can swap the slot for a list (e.g. a seasonal one).
export async function FinderSection() {
	const settings = await db.settings.findUnique({
		where: { id: 1 },
		select: { homeHighlightListId: true },
	});
	const listId = settings?.homeHighlightListId ?? null;

	const highlight = listId !== null ? await loadListHighlight(listId) : null;
	if (highlight) {
		const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
		const fr = locale === "fr";
		return (
			<section className={homeStyles.wrapper}>
				<HomeSectionHeader
					icon={Award}
					title={dict.home.featuredList}
					hideSubtitle
					action={<HomeHighlightGear />}
				/>
				{/* Same card as /lists, with posters from the list beside it. */}
				<FeaturedListRow
					card={
						<ListPreviewCard
							id={highlight.id}
							title={
								fr ? (highlight.titleFr ?? highlight.title) : highlight.title
							}
							description={
								fr
									? (highlight.descriptionFr ?? highlight.description)
									: highlight.description
							}
							thumbnail={highlight.thumbnail}
							itemCount={highlight.itemCount}
						/>
					}
					items={highlight.items}
				/>
			</section>
		);
	}

	const stacks = await loadFinderStacks();
	if (stacks.length === 0) return null;
	return <FinderPanel stacks={stacks} action={<HomeHighlightGear />} />;
}
