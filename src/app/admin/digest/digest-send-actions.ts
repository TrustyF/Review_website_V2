"use server";
import { db } from "@/server/db/client";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
	type DigestFailure,
	type DigestSendMode,
	digestMissedWhere,
	sendWeeklyDigest,
} from "@/server/email/send-weekly-digest";
import { formatSummaryList } from "@/server/maintenance/cron/job-summary";

// Same jobName as the (now unscheduled) cron script, so this still shows up
// in /admin/logs the same way a cron run would.
const JOB_NAME = "weekly_digest";

export type SendDigestResult =
	| {
			sent: false;
			reason: "noSubscribers" | "noActivity" | "nobodyMissed" | "inProgress";
	  }
	| { sent: true; recipientCount: number; failed: DigestFailure[] };

export type DigestRunStatus = {
	lastRunAt: Date | null;
	// Subscribers the latest run hasn't reached: failed sends, or subscribed since.
	missedCount: number;
};

const SKIP_SUMMARY = {
	noSubscribers: "No subscribers — skipped.",
	noActivity: "No rating/review activity in the past week — skipped.",
	nobodyMissed: "Everyone already has the latest digest — skipped.",
} as const;

// Single app process, so this stops a double click (or two tabs) sending twice at once.
let sendInProgress = false;

export async function getDigestRunStatus(): Promise<DigestRunStatus> {
	await requireAdmin();
	const settings = await db.settings.findUnique({ where: { id: 1 } });
	const lastRunAt = settings?.digestLastRunAt ?? null;
	const missedCount = lastRunAt
		? await db.user.count({ where: digestMissedWhere(lastRunAt) })
		: 0;
	return { lastRunAt, missedCount };
}

export async function sendWeeklyDigestNow(
	mode: DigestSendMode,
): Promise<SendDigestResult> {
	await requireAdmin();
	// Returned, not thrown: production builds mask thrown server action messages.
	if (sendInProgress) return { sent: false, reason: "inProgress" };
	sendInProgress = true;
	const label = mode === "retry" ? "(manual retry)" : "(manual send)";

	try {
		const result = await sendWeeklyDigest(mode);
		if (!result.sent) {
			await db.cronJobRun.create({
				data: {
					jobName: JOB_NAME,
					status: "SUCCESS",
					summary: `${SKIP_SUMMARY[result.reason]} ${label}`,
				},
			});
			return result;
		}

		const failedLines = result.failed.map((f) => `${f.email}: ${f.error}`);
		await db.cronJobRun.create({
			data: {
				jobName: JOB_NAME,
				status: result.failed.length > 0 ? "FAILURE" : "SUCCESS",
				summary: [
					`Sent weekly digest to ${result.recipientCount} subscriber(s). ${label}`,
					...(failedLines.length > 0
						? [
								`Failed for ${failedLines.length} — retry from /admin/digest:`,
								...formatSummaryList(failedLines),
							]
						: formatSummaryList(result.titles)),
				].join("\n"),
			},
		});
		return {
			sent: true,
			recipientCount: result.recipientCount,
			failed: result.failed,
		};
	} catch (e) {
		await db.cronJobRun.create({
			data: {
				jobName: JOB_NAME,
				status: "FAILURE",
				summary: `${e instanceof Error ? e.message : String(e)} ${label}`,
			},
		});
		throw e;
	} finally {
		sendInProgress = false;
	}
}
