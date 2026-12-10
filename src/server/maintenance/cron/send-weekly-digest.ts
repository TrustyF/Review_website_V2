import { db } from "@/server/db/client";
import { sendWeeklyDigest } from "@/server/email/send-weekly-digest";
import { appendJobSummary, formatSummaryList } from "./job-summary";

async function main() {
	// `npm run weekly_digest -- retry` re-sends to only those the latest run missed.
	const mode = process.argv[2] === "retry" ? "retry" : "new";
	const result = await sendWeeklyDigest(mode);
	if (!result.sent) {
		await appendJobSummary([`Nothing sent (${result.reason}) — skipped.`]);
		return;
	}

	await appendJobSummary([
		`Sent weekly digest to ${result.recipientCount} subscriber(s).`,
		...formatSummaryList(result.titles),
	]);
	if (result.failed.length > 0) {
		// Non-zero exit so run-and-notify.sh records the partial failure.
		console.error(
			[
				`Failed for ${result.failed.length} — rerun with \`-- retry\`:`,
				...formatSummaryList(
					result.failed.map((f) => `${f.email}: ${f.error}`),
				),
			].join("\n"),
		);
		process.exitCode = 1;
	}
}

main()
	.catch((e) => {
		console.error(e);
		process.exit(1);
	})
	.finally(async () => {
		await db.$disconnect();
	});
