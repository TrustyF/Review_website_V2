import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { auth } from "@/auth";
import { getNotifications } from "@/components/notifications/notification-actions";
import { NotificationFeed } from "@/components/notifications/notification-feed";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./notifications.module.sass";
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
			<PageHeader
				className={styles.header}
				back={{ href: "/account", label: dict.notifications.backToAccount }}
				icon={Bell}
				title={dict.notifications.title}
			/>
			<NotificationFeed notifications={notifications} />
		</div>
	);
}
