import { db } from "@/server/db/client";
import { sendEmail } from "@/server/email/mailer";
import { toAbsoluteUrl } from "@/server/lib/site-url";
import {
	buildDigestEmailProps,
	DigestEmailProps,
} from "@/server/email/digest-email-props";
import { buildUnsubscribeToken } from "@/server/email/unsubscribe-token";
import LatestActivityEmail from "@/emails/latest-activity-email";
import { isLocale, type Locale } from "@/lib/i18n/get-locale";

export type DigestFailure = { email: string; error: string };

export type WeeklyDigestResult =
	| { sent: false; reason: "noSubscribers" | "noActivity" | "nobodyMissed" }
	| {
			sent: true;
			recipientCount: number;
			failed: DigestFailure[];
			titles: string[];
	  };

// "new" sends a fresh digest to every subscriber; "retry" re-sends to only the
// subscribers the latest run missed (failed sends, or not stamped since).
export type DigestSendMode = "new" | "retry";

const SUBSCRIBED = { newsletterOptIn: true, email: { not: null } } as const;

// Subscribers not stamped since the latest run — what a retry would reach.
export function digestMissedWhere(lastRunAt: Date) {
	return {
		...SUBSCRIBED,
		OR: [{ digestSentAt: null }, { digestSentAt: { lt: lastRunAt } }],
	};
}

// Shared by the cron script and the admin "send now" action, so both go
// through the exact same recipient query/send path.
export async function sendWeeklyDigest(
	mode: DigestSendMode = "new",
): Promise<WeeklyDigestResult> {
	const settings = await db.settings.findUnique({ where: { id: 1 } });
	if (mode === "retry" && !settings?.digestLastRunAt) {
		throw new Error("No previous digest run to retry");
	}
	// A retry counts as part of the run it completes, so it reuses that run's timestamp.
	const runAt = mode === "retry" ? settings!.digestLastRunAt! : new Date();

	const recipients = await db.user.findMany({
		where: mode === "retry" ? digestMissedWhere(runAt) : SUBSCRIBED,
		select: { id: true, email: true, preferredLanguage: true },
	});
	if (recipients.length === 0) {
		return {
			sent: false,
			reason: mode === "retry" ? "nobodyMissed" : "noSubscribers",
		};
	}

	const localeOf = (preferredLanguage: string): Locale =>
		isLocale(preferredLanguage) ? preferredLanguage : "en";

	// Content is identical for everyone sharing a locale — built once per locale, up front,
	// so "nothing to send" is known before anyone is emailed or the run is recorded.
	const propsByLocale = new Map<Locale, DigestEmailProps | null>();
	for (const locale of new Set(
		recipients.map((r) => localeOf(r.preferredLanguage)),
	)) {
		propsByLocale.set(
			locale,
			await buildDigestEmailProps(locale, { persistBanner: true }),
		);
	}
	const anyProps = [...propsByLocale.values()].find((p) => p !== null);
	if (!anyProps) return { sent: false, reason: "noActivity" };

	if (mode === "new") {
		await db.settings.upsert({
			where: { id: 1 },
			create: { id: 1, digestLastRunAt: runAt },
			update: { digestLastRunAt: runAt },
		});
	}

	let sentCount = 0;
	const failed: DigestFailure[] = [];
	for (const recipient of recipients) {
		const props = propsByLocale.get(localeOf(recipient.preferredLanguage));
		if (!props) continue;

		const unsubscribeUrl = toAbsoluteUrl(
			`/api/unsubscribe?token=${buildUnsubscribeToken(recipient.id, "newsletterOptIn")}`,
		);
		// One bad address or SMTP hiccup mustn't stop everyone after it.
		try {
			await sendEmail({
				to: recipient.email!,
				subject: props.dict.digest.subject,
				react: LatestActivityEmail({ ...props, unsubscribeUrl }),
				unsubscribeUrl,
			});
		} catch (err) {
			console.error(`Weekly digest failed for ${recipient.email}`, err);
			failed.push({
				email: recipient.email!,
				error: err instanceof Error ? err.message : String(err),
			});
			continue;
		}
		// Stamped right after each success, so a crash mid-run still leaves an exact record.
		await db.user.update({
			where: { id: recipient.id },
			data: { digestSentAt: runAt },
		});
		sentCount++;
	}

	// Same anticipated set for every locale; stamped so next week's digest rotates past them.
	if (
		mode === "new" &&
		sentCount > 0 &&
		anyProps.anticipatedMediaIds.length > 0
	) {
		await db.media.updateMany({
			where: { id: { in: anyProps.anticipatedMediaIds } },
			data: { digestFeaturedAt: new Date() },
		});
	}

	return {
		sent: true,
		recipientCount: sentCount,
		failed,
		titles: anyProps.recentWatches.map((w) => w.title),
	};
}
