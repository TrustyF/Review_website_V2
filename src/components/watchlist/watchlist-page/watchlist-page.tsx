import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { auth } from "@/auth";
import { Link } from "@/components/ui/link";
import { db } from "@/server/db/client";
import { toMediaRecord } from "@/components/media/types";
import { WatchlistGrid } from "@/components/watchlist/watchlist-grid/watchlist-grid";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import styles from "./watchlist-page.module.sass";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { WatchlistIcon } from "@/components/icons/watchlist-icon";

// Same shape as ListDetailPage, but scoped to the signed-in user; newest-first, re-sortable client-side.
export async function WatchlistPage() {
	const session = await auth();
	if (!session?.user) redirect(loginHref("/watchlist"));
	const dict = await getDictionary();

	const items = await db.watchlistItem.findMany({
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

	const media = items
		.filter((item) => !item.media.isDeleted)
		.map((item) => toMediaRecord(item.media));

	return (
		<div className={styles.wrapper}>
			<Link href="/account" className={styles.back_link}>
				<InlineChevron direction="left" />
				{dict.watchlist.backToAccount}
			</Link>
			<h1 className={styles.title}>
				<WatchlistIcon size={20} className={styles.title_icon} />
				{dict.watchlist.title}
			</h1>
			{media.length === 0 ? (
				<p className={styles.empty}>{dict.watchlist.empty}</p>
			) : (
				<WatchlistGrid media={media} />
			)}
		</div>
	);
}
