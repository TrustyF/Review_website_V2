import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { Link } from "@/components/ui/link";
import { auth } from "@/auth";
import { getMyRecommendationRequests } from "@/components/recommendations/recommendation-request-actions";
import { RecommendationRequestPageClient } from "@/components/recommendations/recommendation-request-page-client";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import styles from "./recommendation-request.module.sass";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { MailPlus } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.recommendationRequest.title };
}

export default async function RecommendationRequestPage() {
	const session = await auth();
	if (!session?.user?.id)
		redirect(loginHref("/account/recommendation-request"));

	const [requests, dict] = await Promise.all([
		getMyRecommendationRequests(),
		getDictionary(),
	]);

	return (
		<div className={styles.wrapper}>
			<Link href="/account" className={styles.back_link}>
				<InlineChevron direction="left" />
				{dict.recommendationRequest.backToAccount}
			</Link>
			<h1 className={styles.title}>
				<MailPlus size={20} className={styles.title_icon} />
				{dict.recommendationRequest.title}
			</h1>
			<p className={styles.subtitle}>{dict.recommendationRequest.subtitle}</p>
			<RecommendationRequestPageClient initialRequests={requests} />
		</div>
	);
}
