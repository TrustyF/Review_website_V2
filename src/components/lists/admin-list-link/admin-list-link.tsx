"use client";
import type { ReactNode } from "react";
import { Link } from "@/components/ui/link";
import { useIsDesktopAdmin } from "@/lib/use-is-desktop-admin";
import styles from "./admin-list-link.module.sass";

type Props = {
	href: string;
	children: ReactNode;
};

// Small admin-only text link for list management ("New list", "Edit").
export function AdminListLink({ href, children }: Props) {
	const isAdmin = useIsDesktopAdmin();
	if (!isAdmin) return null;

	return (
		<Link href={href} className={styles.link}>
			{children}
		</Link>
	);
}
