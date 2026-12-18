import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./my-lists-page.module.sass";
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
			<PageHeader
				className={styles.header}
				back={{ href: "/account", label: dict.account.backToAccount }}
				icon={LayoutGrid}
				title={dict.account.recommendations}
			/>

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
