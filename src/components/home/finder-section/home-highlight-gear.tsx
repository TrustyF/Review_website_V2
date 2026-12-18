"use client";
import { Settings } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useIsDesktopAdmin } from "@/lib/use-is-desktop-admin";
import { useHomeHighlightStore } from "./home-highlight-store";
import styles from "./finder-section.module.sass";

// Admin-only gear in the section header; opens HomeHighlightModal.
export function HomeHighlightGear() {
	const isAdmin = useIsDesktopAdmin();
	const open = useHomeHighlightStore((s) => s.open);
	if (!isAdmin) return null;

	return (
		<Clickable
			className={styles.gear}
			aria-label="Change home highlight"
			title="Change home highlight"
			onClick={open}>
			<Settings size={16} />
		</Clickable>
	);
}
