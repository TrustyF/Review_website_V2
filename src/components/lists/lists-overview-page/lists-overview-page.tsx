import { LayoutGrid } from "lucide-react";
import { db } from "@/server/db/client";
import { ListPreviewGrid } from "@/components/lists/list-preview-grid/list-preview-grid";
import { AdminListLink } from "@/components/lists/admin-list-link/admin-list-link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./lists-overview-page.module.sass";

// Server Component for /lists: every list, newest first.
export async function ListsOverviewPage() {
	// targetUserId: null excludes recommendation lists — those are private to whoever they're for.
	const [lists, dict, locale] = await Promise.all([
		db.list.findMany({
			where: { targetUserId: null },
			include: { _count: { select: { items: true } } },
			orderBy: { createDate: "desc" },
		}),
		getDictionary(),
		getLocale(),
	]);

	return (
		<div className={styles.wrapper}>
			<PageHeader
				icon={LayoutGrid}
				title={dict.nav.lists}
				action={<AdminListLink href="/lists/new">New list</AdminListLink>}
			/>

			<ListPreviewGrid lists={lists} locale={locale} emptyText={dict.lists.empty} />
		</div>
	);
}
