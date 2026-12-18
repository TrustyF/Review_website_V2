import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { Link } from "@/components/ui/link";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { AccountSettingsForm } from "@/components/account/account-settings-form/account-settings-form";
import { ChangePasswordSection } from "@/components/account/change-password-section/change-password-section";
// import { DeleteAccountSection } from "@/components/account/delete-account-section/delete-account-section";
import styles from "./settings.module.sass";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Settings } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.account.settingsTitle };
}

export default async function AccountSettingsPage() {
	const session = await auth();
	if (!session?.user?.id) redirect(loginHref("/account/settings"));

	// Reads from DB, not session, since updateAccountSettings writes DB directly without refreshing the JWT.
	const [user, dict] = await Promise.all([
		db.user.findUnique({
			where: { id: session.user.id },
			select: {
				preferredLanguage: true,
				newsletterOptIn: true,
				listAddEmailOptIn: true,
				showSpoilers: true,
				username: true,
				passwordHash: true,
			},
		}),
		getDictionary(),
	]);
	if (!user) redirect(loginHref("/account/settings"));

	return (
		<div className={styles.wrapper}>
			<Link href="/account" className={styles.back_link}>
				<InlineChevron direction="left" />
				{dict.account.backToAccount}
			</Link>
			<h1 className={styles.title}>
				<Settings size={20} className={styles.title_icon} />
				{dict.account.settingsTitle}
			</h1>
			<AccountSettingsForm
				initial={{
					preferredLanguage: user.preferredLanguage,
					newsletterOptIn: user.newsletterOptIn,
					listAddEmailOptIn: user.listAddEmailOptIn,
					showSpoilers: user.showSpoilers,
					username: user.username,
				}}
			/>
			{user.passwordHash !== null && <ChangePasswordSection />}
			{/* Disabled until recommendation lists are untied from accounts (they'd turn public on delete). */}
			{/* <DeleteAccountSection hasPassword={user.passwordHash !== null} /> */}
		</div>
	);
}
