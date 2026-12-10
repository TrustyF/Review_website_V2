import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { Link } from "@/components/ui/link";
import { Eye, LayoutGrid, MailPlus, Settings } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { toMediaRecord } from "@/components/media/types";
import { AvatarPicker } from "@/components/account/avatar-picker/avatar-picker";
import { getAvatarGroups } from "@/server/avatars/avatar-catalog";
import { WatchlistStack } from "@/components/watchlist/watchlist-stack/watchlist-stack";
import { WatchlistIcon } from "@/components/icons/watchlist-icon";
import { Tip } from "@/components/tips/tip/tip";
import { SignOutButton } from "@/components/account/sign-out-button/sign-out-button";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import { displayName } from "@/lib/display-name";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import styles from "./account.module.sass";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.pageTitles.account };
}

export default async function AccountPage() {
	const session = await auth();
	if (!session?.user?.id) redirect(loginHref("/account"));
	const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);

	// image/username read from DB (not session) since avatar/settings updates write DB directly without refreshing the JWT.
	const user = await db.user.findUnique({
		where: { id: session.user.id },
		select: { image: true, username: true },
	});
	if (!user) redirect(loginHref("/account"));

	const heading = displayName({
		username: user.username,
		name: session.user.name,
		email: session.user.email,
	});

	const watchlistItems = await db.watchlistItem.findMany({
		where: { userId: session.user.id },
		orderBy: { addedAt: "desc" },
		include: {
			media: {
				include: {
					movie: true,
					tvShow: true,
					manga: true,
					comic: true,
					game: true,
					book: true,
					review: true,
					mediaGenres: { include: { genre: true } },
				},
			},
		},
	});
	const seenCount = await db.watchedItem.count({
		where: { userId: session.user.id, media: { isDeleted: false } },
	});
	const watchlistMedia = watchlistItems
		.filter((item) => !item.media.isDeleted)
		.map((item) => toMediaRecord(item.media));

	// Admin-curated lists targeted at this user; capped to 4 (2x2) as a preview, not the full set.
	const MAX_VISIBLE_LISTS = 4;
	const recommendationListsAll = await db.list.findMany({
		// Empty ones are still being put together (see list-detail-page.tsx).
		where: { targetUserId: session.user.id, items: { some: {} } },
		include: { _count: { select: { items: true } } },
		orderBy: { createDate: "desc" },
	});
	const recommendationLists = recommendationListsAll.slice(
		0,
		MAX_VISIBLE_LISTS,
	);

	const pendingRequest = await db.recommendationRequest.findFirst({
		where: { userId: session.user.id, status: "PENDING" },
		select: { id: true },
	});

	return (
		<div className={styles.wrapper}>
			<div className={styles.header}>
				<AvatarPicker initialSrc={user.image} groups={getAvatarGroups()} />
				<div className={styles.identity}>
					<h1 className={styles.name}>{heading}</h1>
					{heading !== session.user.email && (
						<p className={styles.email}>{session.user.email}</p>
					)}
					{/*<p className={styles.role}>*/}
					{/*	{session.user.role === "ADMIN" ? "Admin" : "Member"}*/}
					{/*</p>*/}
				</div>
				<Link
					href="/account/settings"
					className={styles.settings_link}
					aria-label={dict.account.settingsAriaLabel}>
					<Settings size={18} />
				</Link>
			</div>

			<Tip id="recommendation" text={dict.tips.recommendation} side="top">
				<Link
					href="/account/recommendation-request"
					className={styles.ask_recommendation}>
					<MailPlus size={25} className={styles.section_icon} />
					<div className={styles.ask_recommendation_text}>
						<span className={styles.section_title}>
							{dict.account.askForRecommendation}
						</span>
						<span className={styles.ask_recommendation_hint}>
							{pendingRequest
								? dict.account.askForRecommendationPending
								: dict.account.askForRecommendationHint}
						</span>
					</div>
				</Link>
			</Tip>

			<div className={styles.grid}>
				<Tip
					id="recommendationLists"
					text={dict.tips.recommendationLists}
					after="recommendation"
					side="top">
					<Link href="/account/lists" className={styles.lists}>
						<h2 className={styles.section_title}>
							<LayoutGrid size={18} className={styles.section_icon} />
							{dict.account.recommendations}
						</h2>
						{recommendationLists.length === 0 ? (
							<p className={styles.empty}>
								{dict.account.recommendationsEmpty}
							</p>
						) : (
							<div className={styles.lists_stack}>
								{recommendationLists.map((list) => (
									<ListPreviewCard
										key={list.id}
										id={list.id}
										// Falls back to English when untranslated, like Review.bodyFr.
										title={
											locale === "fr"
												? (list.titleFr ?? list.title)
												: list.title
										}
										description={null}
										thumbnail={list.thumbnail}
										itemCount={list._count.items}
										linked={false}
									/>
								))}
							</div>
						)}
					</Link>
				</Tip>
				<Tip
					id="accountWatchlist"
					text={dict.tips.accountWatchlist}
					after="recommendationLists"
					side="top">
					<Link href="/watchlist" className={styles.watchlist}>
						<h2 className={styles.section_title}>
							<WatchlistIcon size={18} className={styles.section_icon} />
							{dict.account.watchlistCard}
						</h2>
						{watchlistMedia.length === 0 ? (
							<p className={styles.empty}>{dict.watchlist.empty}</p>
						) : (
							<WatchlistStack media={watchlistMedia} />
						)}
					</Link>
				</Tip>
				<Link href="/seen" className={styles.seen}>
					<span className={styles.section_title}>
						<Eye size={18} className={styles.section_icon} />
						{dict.seen.cardTitle}
					</span>
					<span className={styles.seen_count}>
						{dict.seen.cardCount(seenCount)} →
					</span>
				</Link>
			</div>

			<div className={styles.sign_out}>
				<SignOutButton />
			</div>
		</div>
	);
}
