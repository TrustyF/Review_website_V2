"use client";
import { useEffect } from "react";
import { Link } from "@/components/ui/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import {
	refreshUnreadCount,
	useUnreadCountStore,
} from "@/components/notifications/unread-count-store";
import { isNavActive } from "@/lib/nav-active";
import { useDictionary } from "@/lib/i18n/i18n-context";
import style from "./notification-bell.module.sass";

// Refetch on route change (pathname signal), not just on mount; avoids polling/SSE.
// NotificationFeed also updates the shared count when it marks things read.
export function NotificationBell() {
	const dict = useDictionary();
	const pathname = usePathname();
	const unreadCount = useUnreadCountStore((s) => s.count);

	useEffect(() => {
		void refreshUnreadCount().catch(() => {});
	}, [pathname]);

	return (
		<Link
			href="/account/notifications"
			className={style.link}
			aria-current={
				isNavActive(pathname, "/account/notifications") ? "page" : undefined
			}
			aria-label={
				unreadCount > 0
					? dict.notifications.unreadAriaLabel(unreadCount)
					: dict.notifications.title
			}
			title={dict.notifications.title}>
			<Bell size={18} />
			{unreadCount > 0 && (
				<span className={style.badge}>
					{unreadCount > 9 ? "9+" : unreadCount}
				</span>
			)}
		</Link>
	);
}
