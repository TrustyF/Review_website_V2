import type { ComponentType, ReactNode } from "react";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Link } from "@/components/ui/link";
import styles from "./page-header.module.sass";

type Props = {
	title: ReactNode;
	// Dim icon before the title. No "use client" here, so server pages can pass the component.
	icon?:
		| ComponentType<{ size?: number; className?: string | undefined }>
		| undefined;
	subtitle?: ReactNode;
	// Dim figure on the right, e.g. "42 titles".
	count?: ReactNode;
	// Right-aligned slot for a link or control.
	action?: ReactNode;
	back?: { href: string; label: ReactNode } | undefined;
	// Pages that space children with a flex gap pass a class that zeroes the bottom margin.
	className?: string | undefined;
};

// Page title row: optional back link, icon + h1, subtitle, and a right-hand count or action.
export function PageHeader({
	title,
	icon: Icon,
	subtitle,
	count,
	action,
	back,
	className,
}: Props) {
	const hasEnd = count !== undefined || action !== undefined;
	return (
		<div
			className={className ? `${styles.header} ${className}` : styles.header}>
			{back && (
				<Link href={back.href} className={styles.back_link}>
					<InlineChevron direction="left" />
					{back.label}
				</Link>
			)}
			<div className={styles.row}>
				<div>
					<h1 className={styles.title}>
						{Icon && <Icon size={20} className={styles.icon} />}
						{title}
					</h1>
					{subtitle && <p className={styles.subtitle}>{subtitle}</p>}
				</div>
				{hasEnd && (
					<div className={styles.end}>
						{count !== undefined && (
							<span className={styles.count}>{count}</span>
						)}
						{action}
					</div>
				)}
			</div>
		</div>
	);
}
