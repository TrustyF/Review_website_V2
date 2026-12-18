"use client";
import { useIsDesktopAdmin } from "@/lib/use-is-desktop-admin";
import styles from "./list-id-badge.module.sass";

type Props = {
	listId: number;
};

// Admin-only — for copying an id into add-movies-to-list.ts's listId arg without digging through the DB/URL.
export function ListIdBadge({ listId }: Props) {
	const isAdmin = useIsDesktopAdmin();
	if (!isAdmin) return null;

	return <span className={styles.badge}>#{listId}</span>;
}
