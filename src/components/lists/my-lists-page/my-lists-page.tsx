import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { auth } from "@/auth";
import { Link } from "@/components/ui/link";
import { db } from "@/server/db/client";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import styles from "./my-lists-page.module.sass";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { LayoutGrid } from "lucide-react";

// Server Component for /account/lists: every recommendation list targeting the signed-in user; the click-through for account/page.tsx's recommendations panel.
export async function MyListsPage() {
	const session = await auth();
	if (!session?.user?.id) redirect(loginHref("/account/lists"));
	const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);

	const lists = await db.list.findMany({
		// Empty ones are still being put together (see list-detail-page.tsx).
		where: { targetUserId: session.user.id, items: { some: {} } },
		include: { _count: { select: { items: true } } },
		orderBy: { createDate: "desc" },
	});

	return (
		<div className={styles.wrapper}>
			<Link href="/account" className={styles.back_link}>
				<InlineChevron direction="left" />
				{dict.account.backToAccount}
			</Link>
			<div className={styles.header}>
				<h1 className={styles.title}>
					<LayoutGrid size={20} className={styles.title_icon} />
					{dict.account.recommendations}
				</h1>
			</div>

			{lists.length === 0 ? (
				<p className={styles.empty}>{dict.account.recommendationsEmpty}</p>
			) : (
				<div className={styles.grid}>
					{lists.map((list) => (
						<ListPreviewCard
							key={list.id}
							id={list.id}
							// Falls back to English when untranslated, like Review.bodyFr.
							title={
								locale === "fr" ? (list.titleFr ?? list.title) : list.title
							}
							description={
								locale === "fr"
									? (list.descriptionFr ?? list.description)
									: list.description
							}
							thumbnail={list.thumbnail}
							itemCount={list._count.items}
						/>
					))}
				</div>
			)}
		</div>
	);
}
