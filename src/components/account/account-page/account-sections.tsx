import { Eye, LayoutGrid, MailPlus } from "lucide-react";
import { Link } from "@/components/ui/link";
import { Tip } from "@/components/tips/tip/tip";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import {
	HomeSectionHeader,
	type SectionIcon,
} from "@/components/home/home-section-header";
import { OneRowMediaGrid } from "@/components/media/media-grids/one-row-media-grid/one-row-media-grid";
import { MediaCardDisplayProvider } from "@/components/media/media-card-display-context";
import type { MediaCardRecord } from "@/components/media/types";
import { WatchlistIcon } from "@/components/icons/watchlist-icon";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { AccountPageData } from "./account-data";
import sectionStyles from "@/components/home/home-section.module.sass";
import styles from "./account-sections.module.sass";

// Lists shown in the panel; the rest are behind "See all".
const MAX_LISTS = 3;

// The three counts in the profile column, in the same order as the sections.
export function accountFigures(data: AccountPageData, dict: Dictionary) {
	return [
		{
			href: "/account/lists",
			value: data.listCount,
			label: dict.account.recommendations,
		},
		{
			href: "/watchlist",
			value: data.watchlistCards.length,
			label: dict.account.watchlistCard,
		},
		{ href: "/seen", value: data.seenCount, label: dict.seen.cardTitle },
	];
}

type RowProps = {
	title: string;
	icon: SectionIcon;
	href: string;
	items: MediaCardRecord[];
	empty: string;
	seeAllLabel: string;
	dimWatched?: boolean;
};

// HomeMediaRow, except it keeps its header and says so when empty.
function AccountMediaRow({
	title,
	icon,
	href,
	items,
	empty,
	seeAllLabel,
	dimWatched = true,
}: RowProps) {
	return (
		<section
			className={`${sectionStyles.wrapper} ${styles.area} ${items.length > 0 ? styles.area_grid : ""}`}>
			<HomeSectionHeader
				title={title}
				icon={icon}
				titleHref={href}
				hideSubtitle
				{...(items.length > 0 ? { seeAll: { href, label: seeAllLabel } } : {})}
			/>
			{items.length === 0 ? (
				<p className={`${sectionStyles.body} ${styles.empty}`}>{empty}</p>
			) : (
				<MediaCardDisplayProvider
					showTitle={false}
					fade={false}
					dimWatched={dimWatched}>
					<OneRowMediaGrid items={items} />
				</MediaCardDisplayProvider>
			)}
		</section>
	);
}

type MainProps = { data: AccountPageData; dict: Dictionary };

// Right-hand column: lists (with the request button), watchlist and seen.
export function AccountMain({ data, dict }: MainProps) {
	return (
		<div className={styles.main}>
			<Tip
				id="recommendationLists"
				text={dict.tips.recommendationLists}
				after="recommendation"
				side="bottom">
				<section className={`${sectionStyles.wrapper} ${styles.area}`}>
					{/* Wraps the button under the heading on phones instead of squeezing it. */}
					<div className={styles.lists_head}>
						<HomeSectionHeader
							title={dict.account.recommendations}
							icon={LayoutGrid}
							titleHref="/account/lists"
							hideSubtitle
							{...(data.listCount > MAX_LISTS
								? {
										seeAll: {
											href: "/account/lists",
											label: dict.home.seeAll,
										},
									}
								: {})}
						/>
						<Tip
							id="recommendation"
							text={dict.tips.recommendation}
							side="bottom">
							<Link
								href="/account/recommendation-request"
								className={styles.request}>
								<MailPlus size={17} />
								{dict.account.askForRecommendation}
							</Link>
						</Tip>
					</div>
					{data.lists.length === 0 ? (
						<p className={`${sectionStyles.body} ${styles.empty}`}>
							{dict.account.recommendationsEmpty}
						</p>
					) : (
						<div className={`${sectionStyles.body} ${styles.lists}`}>
							{data.lists.slice(0, MAX_LISTS).map((list) => (
								<ListPreviewCard
									key={list.id}
									id={list.id}
									title={list.title}
									description={null}
									thumbnail={list.thumbnail}
									itemCount={list.itemCount}
								/>
							))}
						</div>
					)}
				</section>
			</Tip>

			<Tip
				id="accountWatchlist"
				text={dict.tips.accountWatchlist}
				after="recommendationLists"
				side="bottom">
				<AccountMediaRow
					title={dict.account.watchlistCard}
					icon={WatchlistIcon}
					href="/watchlist"
					items={data.watchlistCards}
					empty={dict.watchlist.empty}
					seeAllLabel={dict.home.seeAll}
				/>
			</Tip>
			<AccountMediaRow
				title={dict.seen.cardTitle}
				icon={Eye}
				href="/seen"
				items={data.recentSeenCards}
				empty={dict.seen.empty}
				seeAllLabel={dict.home.seeAll}
				dimWatched={false}
			/>
		</div>
	);
}
