"use client";
import { useEffect, useState } from "react";
import {
	CirclePlus,
	Crop,
	Image,
	Layers,
	MessageCircleQuestion,
	ScrollText,
	Users,
} from "lucide-react";
import { NavLink } from "@/components/navbar/nav-link";
import { getPendingRecommendationRequestCount } from "@/components/recommendations/recommendation-request-actions";
import { getCronAlertState } from "@/app/admin/logs/logs-actions";
import { useDictionary } from "@/lib/i18n/i18n-context";
import barStyle from "./nav-bar.module.sass";
import style from "./nav-admin-links.module.sass";

type Props = {
	pathname: string;
};

// Pinned to its own corner, but still a child of <nav> so it hides/reveals
// with the rest of the navbar on scroll. Hidden on mobile (NavBarMobile has Add media).
export function NavAdminLinks({ pathname }: Props) {
	const dict = useDictionary();
	const [pendingCount, setPendingCount] = useState(0);
	const [cronAlerts, setCronAlerts] = useState({
		unseenFailures: 0,
		overdueJobs: 0,
	});

	// Refetch on route change, not polling — same tradeoff as NotificationBell.
	useEffect(() => {
		let cancelled = false;
		getPendingRecommendationRequestCount().then((count) => {
			if (!cancelled) setPendingCount(count);
		});
		getCronAlertState()
			.then((state) => {
				if (!cancelled) setCronAlerts(state);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [pathname]);

	// On the logs page itself failures count as seen (its marker may not have saved yet).
	const onLogs = pathname.startsWith("/admin/logs");
	const cronAlertCount =
		cronAlerts.overdueJobs + (onLogs ? 0 : cronAlerts.unseenFailures);

	return (
		<div className={style.add_media_link}>
			<NavLink
				href="/add"
				icon={CirclePlus}
				className={barStyle.link}
				pathname={pathname}>
				{dict.nav.addMedia}
			</NavLink>
			<div className={style.group}>
				<NavLink
					href="/admin/user-lists"
					icon={Users}
					className={barStyle.link}
					pathname={pathname}>
					{dict.nav.userLists}
				</NavLink>
				<div className={style.badge_wrap}>
					<NavLink
						href="/admin/recommendation-requests"
						icon={MessageCircleQuestion}
						className={barStyle.link}
						pathname={pathname}>
						{dict.nav.recommendationRequests}
					</NavLink>
					{pendingCount > 0 && (
						<span className={style.badge}>
							{pendingCount > 9 ? "9+" : pendingCount}
						</span>
					)}
				</div>
				<div className={style.badge_wrap}>
					<NavLink
						href="/admin/logs"
						icon={ScrollText}
						className={barStyle.link}
						pathname={pathname}>
						{dict.nav.cronLogs}
					</NavLink>
					{cronAlertCount > 0 && (
						<span
							className={`${style.badge} ${style.badge_alert}`}
							title="Failed or overdue cron jobs">
							{cronAlertCount > 9 ? "9+" : cronAlertCount}
						</span>
					)}
				</div>
				<NavLink
					href="/admin/digest"
					icon={Image}
					className={barStyle.link}
					pathname={pathname}>
					{dict.nav.digest}
				</NavLink>
				<NavLink
					href="/admin/collection-suggestions"
					icon={Layers}
					className={barStyle.link}
					pathname={pathname}>
					{dict.nav.collectionSuggestions}
				</NavLink>
				<NavLink
					href="/dev/image-crop"
					icon={Crop}
					className={barStyle.link}
					pathname={pathname}
					target="_blank">
					{dict.nav.imageCrop}
				</NavLink>
			</div>
		</div>
	);
}
