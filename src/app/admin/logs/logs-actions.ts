"use server";
import { cookies } from "next/headers";
import { db } from "@/server/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getCronJobHealth } from "@/server/maintenance/cron/cron-schedule";

const SEEN_COOKIE = "admin_logs_seen_at";
// Without a cookie yet (new browser), only recent failures count as unseen.
const UNSEEN_LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;

export type CronAlertState = {
	unseenFailures: number;
	overdueJobs: number;
};

// Powers the Logs link's badge in the admin nav.
export async function getCronAlertState(): Promise<CronAlertState> {
	await requireAdmin();
	const seenRaw = (await cookies()).get(SEEN_COOKIE)?.value;
	const lookback = new Date(Date.now() - UNSEEN_LOOKBACK_MS);
	const seenAt = seenRaw ? new Date(Number(seenRaw)) : lookback;
	const since = seenAt > lookback ? seenAt : lookback;

	const [unseenFailures, health] = await Promise.all([
		db.cronJobRun.count({
			where: { status: "FAILURE", createdAt: { gt: since } },
		}),
		getCronJobHealth(),
	]);
	return {
		unseenFailures,
		overdueJobs: health.filter((job) => job.overdue).length,
	};
}

// Called when /admin/logs is opened, clearing the failure part of the badge.
export async function markCronLogsSeen(): Promise<void> {
	await requireAdmin();
	(await cookies()).set(SEEN_COOKIE, String(Date.now()), {
		httpOnly: true,
		sameSite: "lax",
		path: "/",
		maxAge: 365 * 24 * 60 * 60,
	});
}
