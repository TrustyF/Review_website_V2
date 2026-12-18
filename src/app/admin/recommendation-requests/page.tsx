import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { getRecommendationRequestsForAdmin } from "@/components/recommendations/recommendation-request-actions";
import { RecommendationRequestsPanel } from "./recommendation-requests-panel";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./recommendation-requests.module.sass";

export const metadata: Metadata = { title: "Recommendation requests" };

export default async function AdminRecommendationRequestsPage() {
	const session = await auth();
	if (session?.user?.role !== "ADMIN") notFound();

	const requests = await getRecommendationRequestsForAdmin();

	return (
		<div className={styles.wrapper}>
			<PageHeader className={styles.header} title="Recommendation requests" />
			<RecommendationRequestsPanel initialRequests={requests} />
		</div>
	);
}
