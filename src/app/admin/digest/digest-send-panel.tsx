"use client";
import { useState } from "react";
import { Clickable } from "@/components/ui/clickable";
import styles from "./digest.module.sass";
import {
	type DigestRunStatus,
	getDigestRunStatus,
	type SendDigestResult,
	sendWeeklyDigestNow,
} from "./digest-send-actions";

type Mode = "new" | "retry";

type Status =
	| { state: "idle" | "sending" }
	| { state: "confirming"; mode: Mode }
	| { state: "done"; result: SendDigestResult }
	| { state: "error"; message: string };

// Admin-only, so English like the rest of the admin UI.
const RunDateFormatter = new Intl.DateTimeFormat("en-GB", {
	dateStyle: "medium",
	timeStyle: "short",
});

const SKIP_MESSAGE = {
	noSubscribers: "Nobody is subscribed — nothing sent.",
	noActivity: "No rating/review activity in the past week — nothing to send.",
	nobodyMissed: "Everyone already has the latest digest — nothing sent.",
	inProgress: "A send is already running — nothing sent.",
} as const;

const plural = (n: number) => (n === 1 ? "" : "s");

// There's no automatic schedule — this is the only way the digest goes out.
// Two-step confirm since this emails real subscribers.
export function DigestSendPanel({
	initialRun,
}: {
	initialRun: DigestRunStatus;
}) {
	const [status, setStatus] = useState<Status>({ state: "idle" });
	const [run, setRun] = useState(initialRun);

	async function handleConfirm(mode: Mode) {
		setStatus({ state: "sending" });
		try {
			const result = await sendWeeklyDigestNow(mode);
			setStatus({ state: "done", result });
		} catch {
			setStatus({
				state: "error",
				message: "Failed to send. Check /admin/logs.",
			});
		}
		// Refreshed either way: a crash mid-run can still have reached some people.
		setRun(await getDigestRunStatus().catch(() => run));
	}

	const busy = status.state === "sending" || status.state === "confirming";

	return (
		<div className={styles.send_panel}>
			<h2 className={styles.preview_heading}>Send now</h2>
			<p className={styles.send_description}>
				Sends the current weekly digest to every subscribed user right now.
				There&#39;s no automatic send — this is it.
			</p>
			<p className={styles.send_description}>
				{run.lastRunAt
					? `Last sent ${RunDateFormatter.format(run.lastRunAt)}.`
					: "Never sent yet."}
				{run.lastRunAt && run.missedCount > 0 && (
					<>
						{" "}
						<strong>
							{run.missedCount} subscriber{plural(run.missedCount)} haven&#39;t
							received it
						</strong>{" "}
						(a failed send, or subscribed since).
					</>
				)}
			</p>

			{!busy && (
				<div className={styles.button_row}>
					<Clickable
						className={styles.send_button}
						onClick={() => setStatus({ state: "confirming", mode: "new" })}>
						Send weekly digest now
					</Clickable>
					{run.lastRunAt && run.missedCount > 0 && (
						<Clickable
							className={styles.clear_button}
							onClick={() => setStatus({ state: "confirming", mode: "retry" })}>
							Send only to the {run.missedCount} who missed it
						</Clickable>
					)}
				</div>
			)}

			{status.state === "confirming" && (
				<div className={styles.send_confirm}>
					<span>
						{status.mode === "new"
							? "Send to all subscribers now? This can't be undone."
							: `Send the digest to the ${run.missedCount} subscriber${plural(run.missedCount)} who haven't received it?`}
					</span>
					<div className={styles.button_row}>
						<Clickable
							className={styles.send_button}
							onClick={() => handleConfirm(status.mode)}>
							Yes, send
						</Clickable>
						<Clickable
							className={styles.clear_button}
							onClick={() => setStatus({ state: "idle" })}>
							Cancel
						</Clickable>
					</div>
				</div>
			)}

			{status.state === "sending" && <div>Sending…</div>}

			{status.state === "done" &&
				(status.result.sent ? (
					<div
						className={
							status.result.failed.length > 0 ? styles.error : styles.saved
						}>
						Sent to {status.result.recipientCount} subscriber
						{plural(status.result.recipientCount)}.
						{status.result.failed.length > 0 && (
							<>
								{" "}
								Failed for {status.result.failed.length}:{" "}
								{status.result.failed.map((f) => f.email).join(", ")}. Use
								&ldquo;Send only to the ones who missed it&rdquo; to retry just
								them.
							</>
						)}
					</div>
				) : (
					<div className={styles.saved}>
						{SKIP_MESSAGE[status.result.reason]}
					</div>
				))}

			{status.state === "error" && (
				<div className={styles.error}>{status.message}</div>
			)}
		</div>
	);
}
