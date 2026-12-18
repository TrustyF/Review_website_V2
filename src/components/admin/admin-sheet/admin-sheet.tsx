"use client";
import type { ReactNode } from "react";
import { Clickable } from "@/components/ui/clickable";
import styles from "./admin-sheet.module.sass";

type Props = {
	title: string;
	intro?: ReactNode;
	onClose: () => void;
	children: ReactNode;
};

// Full-screen admin tool shell: a centred column with a title, sections and a Close button.
export function AdminSheet({ title, intro, onClose, children }: Props) {
	return (
		<div className={styles.wrapper}>
			<div className={styles.body}>
				<h2>{title}</h2>
				{intro && <p className={styles.intro}>{intro}</p>}
				{children}
				<Clickable className={styles.close} onClick={onClose}>
					Close
				</Clickable>
			</div>
		</div>
	);
}

export function AdminSheetSection({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<div className={styles.section}>
			<h3 className={styles.section_title}>{title}</h3>
			{children}
		</div>
	);
}

export function AdminSheetDivider() {
	return <span className={styles.divider} />;
}
