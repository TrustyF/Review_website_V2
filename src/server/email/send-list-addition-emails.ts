import { db } from "@/server/db/client";
import { sendEmail } from "@/server/email/mailer";
import { buildUnsubscribeToken } from "@/server/email/unsubscribe-token";
import { toAbsoluteUrl } from "@/server/lib/site-url";
import { resolveEmailPoster } from "@/server/resolvers/poster-resolver";
import ListAdditionEmail, {
	type ListAdditionGroup,
	listAdditionSubject,
} from "@/emails/list-addition-email";
import { getDictionaryForLocale } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/i18n/get-locale";
import { displayName } from "@/lib/display-name";
import type { MediaType, NotificationType } from "@prisma/client";

// A user's batch goes out once this long has passed since their newest pending addition.
export const LIST_ADDITION_DEBOUNCE_MS = 5 * 60 * 1000;
// ...or once the oldest has waited this long, so steady adding can't hold the email back forever.
export const LIST_ADDITION_MAX_WAIT_MS = 30 * 60 * 1000;
// Older unsent rows are ignored, so turning the setting on never mails a backlog.
const LOOKBACK_MS = 24 * 60 * 60 * 1000;
// After a failed send, leave that user alone this long instead of retrying every tick.
const FAILURE_BACKOFF_MS = 30 * 60 * 1000;
const MAX_ITEMS_PER_LIST = 10;
const JOB_NAME = "list_addition_email";
const PLACEHOLDER_POSTER_SRC = "/posters/placeholder.jpg";

const retryAfterByUser = new Map<string, number>();

type PendingRow = {
	id: number;
	type: NotificationType;
	createdAt: Date;
	userId: string;
	listId: number | null;
	mediaId: number | null;
};

async function posterSrcFor(media: {
	id: number;
	type: MediaType;
	externalId: string | null;
	posterPath: string | null;
}): Promise<string> {
	const src = media.posterPath
		? await resolveEmailPoster(
				media.id,
				media.type,
				media.externalId,
				media.posterPath,
			)
		: null;
	return toAbsoluteUrl(src ?? PLACEHOLDER_POSTER_SRC);
}

// Builds and sends one user's batch. Returns a log line, or null when nothing was left to show.
async function sendBatch(
	userId: string,
	rows: PendingRow[],
	send: typeof sendEmail,
): Promise<string | null> {
	const user = await db.user.findUnique({
		where: { id: userId },
		select: {
			email: true,
			username: true,
			name: true,
			preferredLanguage: true,
			listAddEmailOptIn: true,
		},
	});
	if (!user?.email || !user.listAddEmailOptIn) return null;
	const locale: Locale = isLocale(user.preferredLanguage)
		? user.preferredLanguage
		: "en";
	const dict = getDictionaryForLocale(locale);

	const listIds = [
		...new Set(rows.map((r) => r.listId).filter((id) => id !== null)),
	];
	// Still targeted at this user; a retargeted list's old additions aren't theirs anymore.
	const lists = await db.list.findMany({
		where: { id: { in: listIds }, targetUserId: userId },
		select: { id: true, title: true, titleFr: true },
	});
	// Only items still in the list, so an add-then-remove within the window never shows up.
	const listItems = await db.listItem.findMany({
		where: {
			listId: { in: lists.map((l) => l.id) },
			mediaId: {
				in: rows.map((r) => r.mediaId).filter((id) => id !== null),
			},
			media: { isDeleted: false },
		},
		select: {
			listId: true,
			mediaId: true,
			media: {
				select: {
					id: true,
					title: true,
					titleFr: true,
					type: true,
					externalId: true,
					posterPath: true,
					review: { select: { rating: true } },
				},
			},
		},
	});
	const itemByKey = new Map(
		listItems.map((item) => [`${item.listId}:${item.mediaId}`, item]),
	);

	const groups: ListAdditionGroup[] = [];
	for (const list of lists) {
		const listRows = rows.filter((r) => r.listId === list.id);
		const isNew = listRows.some((r) => r.type === "LIST_CREATED");
		const seen = new Set<number>();
		const added = listRows.flatMap((r) => {
			const item =
				r.mediaId !== null
					? itemByKey.get(`${list.id}:${r.mediaId}`)
					: undefined;
			if (!item || seen.has(item.mediaId)) return [];
			seen.add(item.mediaId);
			return [item];
		});
		if (!isNew && added.length === 0) continue;

		const shown = added.slice(0, MAX_ITEMS_PER_LIST);
		groups.push({
			listId: list.id,
			title: locale === "fr" ? (list.titleFr ?? list.title) : list.title,
			listUrl: toAbsoluteUrl(`/lists/${list.id}`),
			isNew,
			moreCount: added.length - shown.length,
			items: await Promise.all(
				shown.map(async ({ media }) => ({
					title: locale === "fr" ? (media.titleFr ?? media.title) : media.title,
					mediaUrl: toAbsoluteUrl(`/media/${media.id}`),
					posterSrc: await posterSrcFor(media),
					rating: media.review?.rating ?? null,
				})),
			),
		});
	}
	if (groups.length === 0) return null;

	const unsubscribeUrl = toAbsoluteUrl(
		`/api/unsubscribe?token=${buildUnsubscribeToken(userId, "listAddEmailOptIn")}`,
	);
	await send({
		to: user.email,
		subject: listAdditionSubject(dict, groups),
		react: ListAdditionEmail({
			dict,
			lists: groups,
			accountUrl: toAbsoluteUrl("/account/settings"),
			unsubscribeUrl,
		}),
		unsubscribeUrl,
	});

	const itemCount = groups.reduce(
		(n, g) => n + g.items.length + g.moreCount,
		0,
	);
	return `${displayName(user)}: ${itemCount} item(s) in ${groups.map((g) => `"${g.title}"`).join(", ")}`;
}

// Emails each opted-in user one batch of their unread list notifications, once they've been
// quiet for LIST_ADDITION_DEBOUNCE_MS or waited LIST_ADDITION_MAX_WAIT_MS. Run every minute.
export async function sendDueListAdditionEmails({
	now = new Date(),
	send = sendEmail,
}: {
	now?: Date;
	send?: typeof sendEmail;
} = {}): Promise<void> {
	const rows = await db.notification.findMany({
		where: {
			emailedAt: null,
			// Already seen in-app, so there's nothing to tell them.
			readAt: null,
			createdAt: { gte: new Date(now.getTime() - LOOKBACK_MS) },
			listId: { not: null },
			user: { listAddEmailOptIn: true, email: { not: null } },
		},
		orderBy: { createdAt: "asc" },
		select: {
			id: true,
			type: true,
			createdAt: true,
			userId: true,
			listId: true,
			mediaId: true,
		},
	});

	const byUser = new Map<string, PendingRow[]>();
	for (const row of rows) {
		const group = byUser.get(row.userId);
		if (group) group.push(row);
		else byUser.set(row.userId, [row]);
	}

	const sent: string[] = [];
	const failed: string[] = [];
	for (const [userId, userRows] of byUser) {
		// Rows are oldest-first.
		const oldest = userRows[0]!.createdAt.getTime();
		const newest = userRows[userRows.length - 1]!.createdAt.getTime();
		const quiet = now.getTime() - newest >= LIST_ADDITION_DEBOUNCE_MS;
		const overdue = now.getTime() - oldest >= LIST_ADDITION_MAX_WAIT_MS;
		if (!quiet && !overdue) continue;
		if ((retryAfterByUser.get(userId) ?? 0) > now.getTime()) continue;

		try {
			const line = await sendBatch(userId, userRows, send);
			// Stamped even when nothing was shown, so those rows aren't re-checked every tick.
			await db.notification.updateMany({
				where: { id: { in: userRows.map((r) => r.id) } },
				data: { emailedAt: now },
			});
			retryAfterByUser.delete(userId);
			if (line) sent.push(line);
		} catch (err) {
			console.error(`List addition email failed for user ${userId}`, err);
			retryAfterByUser.set(userId, now.getTime() + FAILURE_BACKOFF_MS);
			failed.push(
				`${userId}: ${err instanceof Error ? err.message : String(err)}`,
			);
		}
	}

	// Logged only when something happened, not on every quiet tick.
	if (sent.length > 0) {
		await db.cronJobRun.create({
			data: {
				jobName: JOB_NAME,
				status: "SUCCESS",
				summary: [
					`Sent ${sent.length} email(s).`,
					...sent.map((l) => `- ${l}`),
				].join("\n"),
			},
		});
	}
	if (failed.length > 0) {
		await db.cronJobRun.create({
			data: {
				jobName: JOB_NAME,
				status: "FAILURE",
				summary: [
					`Failed for ${failed.length} user(s); retrying in ${FAILURE_BACKOFF_MS / 60_000} min.`,
					...failed.map((l) => `- ${l}`),
				].join("\n"),
			},
		});
	}
}
