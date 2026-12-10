import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { DigestPageClient } from "./digest-page-client";
import { getDigestRunStatus } from "./digest-send-actions";

export const metadata: Metadata = { title: "Digest" };

// Admin area for the weekly digest email: override its banner
// (src/emails/components/digest-banner.tsx) and trigger sends manually.
export default async function DigestPage() {
	const session = await auth();
	if (session?.user?.role !== "ADMIN") notFound();

	const [settings, run] = await Promise.all([
		db.settings.findUnique({ where: { id: 1 } }),
		getDigestRunStatus(),
	]);

	return (
		<DigestPageClient
			initial={{ image: settings?.digestBannerImage ?? null }}
			initialRun={run}
		/>
	);
}
