"use client";
import { Settings } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useIsAdmin } from "@/lib/use-is-admin";
import { useIsMobileViewport } from "@/lib/use-is-mobile-viewport";
import { useHomeHighlightStore } from "./home-highlight-store";
import styles from "./finder-section.module.sass";

// Admin-only gear in the section header; opens HomeHighlightModal.
export function HomeHighlightGear() {
	const sessionIsAdmin = useIsAdmin();
	const isMobileViewport = useIsMobileViewport();
	const open = useHomeHighlightStore((s) => s.open);
	// Mobile admin edits are intentionally unsupported.
	if (!sessionIsAdmin || isMobileViewport) return null;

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
