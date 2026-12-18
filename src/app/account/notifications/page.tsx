import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { Link } from "@/components/ui/link";
import { auth } from "@/auth";
import { getNotifications } from "@/components/notifications/notification-actions";
import { NotificationFeed } from "@/components/notifications/notification-feed";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import styles from "./notifications.module.sass";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Bell } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.notifications.title };
}

export default async function AccountNotificationsPage() {
	const session = await auth();
	if (!session?.user?.id) redirect(loginHref("/account/notifications"));

	const [notifications, dict] = await Promise.all([
		getNotifications(),
		getDictionary(),
	]);

	return (
		<div className={styles.wrapper}>
			<Link href="/account" className={styles.back_link}>
				<InlineChevron direction="left" />
				{dict.notifications.backToAccount}
			</Link>
			<h1 className={styles.title}>
				<Bell size={20} className={styles.title_icon} />
				{dict.notifications.title}
			</h1>
			<NotificationFeed notifications={notifications} />
		</div>
	);
}
