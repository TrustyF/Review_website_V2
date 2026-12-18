import type { CSSProperties } from "react";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import type { Locale } from "@/lib/i18n/get-locale";
import styles from "./list-preview-grid.module.sass";

type GridList = {
	id: number;
	title: string;
	titleFr: string | null;
	description: string | null;
	descriptionFr: string | null;
	thumbnail: string | null;
	_count: { items: number };
};

// Full-page grid of ListPreviewCards (/lists, /account/lists, admin user lists), or the empty text.
export function ListPreviewGrid({
	lists,
	locale,
	emptyText,
}: {
	lists: GridList[];
	locale: Locale;
	emptyText: string;
}) {
	if (lists.length === 0) return <p className={styles.empty}>{emptyText}</p>;

	return (
		<div className={styles.grid}>
			{lists.map((list, index) => (
				<div
					key={list.id}
					className={styles.item}
					style={{ "--stagger-index": index } as CSSProperties}>
					<ListPreviewCard
						id={list.id}
						// Falls back to English when untranslated, like Review.bodyFr.
						title={locale === "fr" ? (list.titleFr ?? list.title) : list.title}
						description={
							locale === "fr"
								? (list.descriptionFr ?? list.description)
								: list.description
						}
						thumbnail={list.thumbnail}
						itemCount={list._count.items}
					/>
				</div>
			))}
		</div>
	);
}
