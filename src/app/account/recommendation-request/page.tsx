import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { auth } from "@/auth";
import { getMyRecommendationRequests } from "@/components/recommendations/recommendation-request-actions";
import { RecommendationRequestPageClient } from "@/components/recommendations/recommendation-request-page-client";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./recommendation-request.module.sass";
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
			<PageHeader
				className={styles.header}
				back={{
					href: "/account",
					label: dict.recommendationRequest.backToAccount,
				}}
				icon={MailPlus}
				title={dict.recommendationRequest.title}
				subtitle={dict.recommendationRequest.subtitle}
			/>
			<RecommendationRequestPageClient initialRequests={requests} />
		</div>
	);
}
