import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Link } from "@/components/ui/link";
import { db } from "@/server/db/client";
import { toMediaRecord } from "@/components/media/types";
import { loginHref } from "@/lib/auth/return-to";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { SeenGrid } from "./seen-grid";
import styles from "./seen-page.module.sass";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Eye } from "lucide-react";

// Everything the signed-in user has marked as seen, newest first. Mirrors WatchlistPage.
export async function SeenPage() {
	const session = await auth();
	if (!session?.user) redirect(loginHref("/seen"));
	const dict = await getDictionary();

	const items = await db.watchedItem.findMany({
		where: { userId: session.user.id },
		orderBy: { watchedAt: "desc" },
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
				{dict.seen.backToAccount}
			</Link>
			<h1 className={styles.title}>
				<Eye size={20} className={styles.title_icon} />
				{dict.seen.title}
			</h1>
			{media.length === 0 ? (
				<p className={styles.empty}>{dict.seen.empty}</p>
			) : (
				<SeenGrid media={media} />
			)}
		</div>
	);
}
