import { db } from "@/server/db/client";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Mirrors crontab.example: how long each scheduled job may go without a run before
// /admin/logs flags it overdue (its interval plus some slack). Keep both in sync.
export const CRON_JOB_MAX_GAP_MS: Record<string, number> = {
	cleanup_posters: DAY_MS + 2 * HOUR_MS,
	cleanup_cropped_images: DAY_MS + 2 * HOUR_MS,
	cleanup_review_images: DAY_MS + 2 * HOUR_MS,
	purge_deleted_changelogs: DAY_MS + 2 * HOUR_MS,
	backup_database: DAY_MS + 2 * HOUR_MS,
	enrich_db: 7 * DAY_MS + 6 * HOUR_MS,
	cleanup_digest_banners: 7 * DAY_MS + 6 * HOUR_MS,
};

export type CronJobHealth = {
	jobName: string;
	lastRunAt: Date | null;
	lastStatus: "SUCCESS" | "FAILURE" | null;
	// null for on-demand jobs (weekly_digest, list_addition_email, …).
	maxGapMs: number | null;
	overdue: boolean;
};

// Latest run of every scheduled job plus any other job that has ever logged a run.
export async function getCronJobHealth(
	now = new Date(),
): Promise<CronJobHealth[]> {
	const latest = await db.$queryRaw<
		{ jobName: string; createdAt: Date; status: "SUCCESS" | "FAILURE" }[]
	>`SELECT DISTINCT ON ("jobName") "jobName", "createdAt", "status"
		FROM "CronJobRun" ORDER BY "jobName", "createdAt" DESC`;
	const byName = new Map(latest.map((r) => [r.jobName, r]));
	const names = [
		...Object.keys(CRON_JOB_MAX_GAP_MS),
		...latest
			.map((r) => r.jobName)
			.filter((n) => !(n in CRON_JOB_MAX_GAP_MS))
			.sort(),
	];

	return names.map((jobName) => {
		const run = byName.get(jobName);
		const maxGapMs = CRON_JOB_MAX_GAP_MS[jobName] ?? null;
		return {
			jobName,
			lastRunAt: run?.createdAt ?? null,
			lastStatus: run?.status ?? null,
			maxGapMs,
			// A job with no runs at all isn't flagged, so a fresh install doesn't nag.
			overdue:
				maxGapMs !== null &&
				run !== undefined &&
				now.getTime() - run.createdAt.getTime() > maxGapMs,
		};
	});
}
