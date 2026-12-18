import { LayoutList } from "lucide-react";
import { loadReviewsPage } from "./all-reviews-query";
import { AllReviewsFeed } from "./all-reviews-feed";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./all-reviews-list-page.module.sass";

// Every reviewed item, sorted by review date. Only the first page is fetched here; AllReviewsFeed fetches the rest as the page scrolls.
export async function AllReviewsListPage() {
	const [{ media, hasMore }, dict] = await Promise.all([
		loadReviewsPage(0),
		getDictionary(),
	]);

	return (
		<div className={styles.wrapper}>
			<PageHeader icon={LayoutList} title={dict.nav.reviews} />
			<AllReviewsFeed initialMedia={media} initialHasMore={hasMore} />
		</div>
	);
}
