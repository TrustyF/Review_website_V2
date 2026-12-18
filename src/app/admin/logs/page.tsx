import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { Link } from "@/components/ui/link";
import { getCronJobHealth } from "@/server/maintenance/cron/cron-schedule";
import { LogsSeenMarker } from "./logs-seen-marker";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./logs.module.sass";

export const metadata: Metadata = { title: "Cron job logs" };

// Admin-only, no i18n locale context — always English.
const DateFormatter = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
});

const MAX_VISIBLE_RUNS = 100;
const HOUR_MS = 60 * 60 * 1000;

function formatAgo(date: Date, now: number): string {
	const hours = Math.floor((now - date.getTime()) / HOUR_MS);
	if (hours < 1) return "under an hour ago";
	if (hours < 48) return `${hours}h ago`;
	return `${Math.floor(hours / 24)} days ago`;
}

function formatGap(ms: number): string {
	const hours = Math.round(ms / HOUR_MS);
	return hours >= 48
		? `every ${Math.round(hours / 24)} days`
		: `every ${hours}h`;
}

type Filters = { job?: string | undefined; failed?: string | undefined };

function filterHref(filters: Filters): string {
	const params = new URLSearchParams();
	if (filters.job) params.set("job", filters.job);
	if (filters.failed) params.set("failed", "1");
	const query = params.toString();
	return query ? `/admin/logs?${query}` : "/admin/logs";
}

// Paper trail of host-crontab jobs (see run-and-notify.sh), one row per CronJobRun.
export default async function AdminLogsPage({
	searchParams,
}: {
	searchParams: Promise<Filters>;
}) {
	const session = await auth();
	if (session?.user?.role !== "ADMIN") notFound();

	const { job, failed } = await searchParams;
	const [health, runs] = await Promise.all([
		getCronJobHealth(),
		db.cronJobRun.findMany({
			where: {
				...(job ? { jobName: job } : {}),
				...(failed ? { status: "FAILURE" as const } : {}),
			},
			orderBy: { createdAt: "desc" },
			take: MAX_VISIBLE_RUNS,
		}),
	]);
	// Server component render, evaluated per request.
	// eslint-disable-next-line react-hooks/purity
	const now = Date.now();

	return (
		<div className={styles.wrapper}>
			<LogsSeenMarker />
			<PageHeader className={styles.header} title="Cron job logs" />

			<table className={styles.health}>
				<thead>
					<tr>
						<th>Job</th>
						<th>Last run</th>
						<th>Status</th>
						<th>Schedule</th>
					</tr>
				</thead>
				<tbody>
					{health.map((row) => (
						<tr
							key={row.jobName}
							className={
								row.overdue || row.lastStatus === "FAILURE"
									? styles.health_bad
									: undefined
							}>
							<td>
								<Link href={filterHref({ job: row.jobName, failed })}>
									{row.jobName}
								</Link>
							</td>
							<td>
								{row.lastRunAt ? (
									<span title={DateFormatter.format(row.lastRunAt)}>
										{formatAgo(row.lastRunAt, now)}
									</span>
								) : (
									"Never run"
								)}
							</td>
							<td>
								{row.overdue
									? "Overdue"
									: row.lastStatus === "FAILURE"
										? "Failed"
										: row.lastStatus === "SUCCESS"
											? "OK"
											: "—"}
							</td>
							<td>{row.maxGapMs ? formatGap(row.maxGapMs) : "On demand"}</td>
						</tr>
					))}
				</tbody>
			</table>

			<div className={styles.filters}>
				<span>Showing:</span>
				<Link
					href={filterHref({ job })}
					className={!failed ? styles.filter_active : undefined}>
					All runs
				</Link>
				<Link
					href={filterHref({ job, failed: "1" })}
					className={failed ? styles.filter_active : undefined}>
					Failures only
				</Link>
				{job && (
					<>
						<span className={styles.filter_job}>{job}</span>
						<Link href={filterHref({ failed })}>× all jobs</Link>
					</>
				)}
			</div>

			{runs.length === 0 ? (
				<p className={styles.empty}>No matching runs.</p>
			) : (
				<ul className={styles.list}>
					{runs.map((run) => {
						const isFailure = run.status === "FAILURE";
						const Icon = isFailure ? TriangleAlert : CircleCheck;
						return (
							<li
								key={run.id}
								className={`${styles.row} ${isFailure ? styles.failed : styles.succeeded}`}>
								<Icon size={16} className={styles.icon} />
								<div className={styles.content}>
									<div className={styles.title_row}>
										<span className={styles.job_name}>{run.jobName}</span>
										<span className={styles.date}>
											{DateFormatter.format(run.createdAt)}
										</span>
									</div>
									{run.summary && (
										<div className={styles.summary}>{run.summary}</div>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
