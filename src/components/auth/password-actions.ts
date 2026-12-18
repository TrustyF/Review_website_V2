"use server";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { sendEmail } from "@/server/email/mailer";
import { toAbsoluteUrl } from "@/server/lib/site-url";
import {
	buildPasswordResetToken,
	matchesPasswordFingerprint,
	readPasswordResetToken,
} from "@/server/email/password-reset-token";
import {
	comparePassword,
	hashPassword,
	passwordProblem,
	type PasswordProblem,
} from "@/lib/password";
import { getDictionaryForLocale } from "@/lib/i18n/get-dictionary";
import { isLocale } from "@/lib/i18n/get-locale";
import PasswordResetEmail from "@/emails/password-reset-email";

// One email per address per window; in-memory is enough for the single self-hosted instance.
const RESEND_WINDOW_MS = 2 * 60 * 1000;
const lastSentAt = new Map<string, number>();

// Always resolves the same way, so the form can't be used to probe which emails have accounts.
export async function requestPasswordReset(rawEmail: string): Promise<void> {
	const email = String(rawEmail ?? "")
		.trim()
		.toLowerCase();
	if (!email || email.length > 254) return;

	const now = Date.now();
	const last = lastSentAt.get(email);
	if (last && now - last < RESEND_WINDOW_MS) return;
	lastSentAt.set(email, now);

	const user = await db.user.findUnique({
		where: { email },
		select: { id: true, passwordHash: true, preferredLanguage: true },
	});
	// Google-only accounts have no password to reset.
	if (!user?.passwordHash) return;

	const dict = getDictionaryForLocale(
		isLocale(user.preferredLanguage) ? user.preferredLanguage : "en",
	);
	const token = buildPasswordResetToken(user.id, user.passwordHash);
	try {
		await sendEmail({
			to: email,
			subject: dict.passwordResetEmail.subject,
			react: PasswordResetEmail({
				dict,
				resetUrl: toAbsoluteUrl(
					`/reset-password?token=${encodeURIComponent(token)}`,
				),
			}),
		});
	} catch (err) {
		console.error("Failed to send password reset email", err);
	}
}

export type ResetPasswordError = PasswordProblem | "invalidLink";

// Returned, not thrown: production builds mask thrown server action messages.
export async function resetPassword(
	token: string,
	password: string,
): Promise<{ error: ResetPasswordError } | undefined> {
	const parsed = readPasswordResetToken(String(token ?? ""));
	if (!parsed) return { error: "invalidLink" };

	const user = await db.user.findUnique({
		where: { id: parsed.userId },
		select: { passwordHash: true },
	});
	if (
		!user?.passwordHash ||
		!matchesPasswordFingerprint(parsed.fingerprint, user.passwordHash)
	)
		return { error: "invalidLink" };

	const problem = passwordProblem(String(password ?? ""));
	if (problem) return { error: problem };

	await db.user.update({
		where: { id: parsed.userId },
		data: { passwordHash: await hashPassword(password) },
	});
	return undefined;
}

export type ChangePasswordError = PasswordProblem | "currentPasswordWrong";

export async function changePassword(
	currentPassword: string,
	newPassword: string,
): Promise<{ error: ChangePasswordError } | undefined> {
	const session = await auth();
	if (!session?.user?.id) throw new Error("Not signed in");

	const user = await db.user.findUnique({
		where: { id: session.user.id },
		select: { passwordHash: true },
	});
	if (
		!user?.passwordHash ||
		!(await comparePassword(String(currentPassword ?? ""), user.passwordHash))
	)
		return { error: "currentPasswordWrong" };

	const problem = passwordProblem(String(newPassword ?? ""));
	if (problem) return { error: problem };

	await db.user.update({
		where: { id: session.user.id },
		data: { passwordHash: await hashPassword(newPassword) },
	});
	return undefined;
}
