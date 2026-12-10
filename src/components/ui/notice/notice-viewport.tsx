"use client";
import { CircleAlert, X } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useNoticeStore } from "@/components/ui/notice/notice-store";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./notice-viewport.module.sass";

// Mounted once in layout.tsx; renders whatever showError() has queued.
export function NoticeViewport() {
	const dict = useDictionary();
	const notices = useNoticeStore((s) => s.notices);
	const dismiss = useNoticeStore((s) => s.dismiss);

	return (
		<div className={styles.viewport} aria-live="assertive">
			{notices.map((notice) => (
				<div key={notice.id} className={styles.notice} role="alert">
					<CircleAlert size={16} className={styles.icon} />
					<span className={styles.message}>{notice.message}</span>
					<Clickable
						className={styles.dismiss}
						aria-label={dict.errors.dismiss}
						onClick={() => dismiss(notice.id)}>
						<X size={14} />
					</Clickable>
				</div>
			))}
		</div>
	);
}
