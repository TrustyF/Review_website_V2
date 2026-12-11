import { ComponentType, ReactNode } from "react";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Link } from "@/components/ui/link";
import styles from "./home-section.module.sass";

export type SectionIcon = ComponentType<{
	size?: number;
	className?: string;
}>;

type Props = {
	title: ReactNode;
	// Shown after the title; lucide icons and src/components/icons both fit.
	icon?: SectionIcon | undefined;
	// One-line description under the title.
	subtitle?: ReactNode | undefined;
	// Drops the empty subtitle line kept for equal header heights.
	hideSubtitle?: boolean | undefined;
	// Omitted when the section has no page of its own to link to.
	seeAll?: { href: string; label: string };
	// Makes the title itself a link too, usually to seeAll's page.
	titleHref?: string | undefined;
	action?: ReactNode | undefined;
};

// Hook-free, so both server and client sections can render it.
export function HomeSectionHeader({
	title,
	icon: Icon,
	subtitle,
	hideSubtitle = false,
	seeAll,
	titleHref,
	action,
}: Props) {
	const titleContent = (
		<>
			{title}
			{Icon && <Icon size={22} className={`${styles.icon}`} />}
		</>
	);
	return (
		<div className={styles.header}>
			<div className={styles.heading}>
				<h2 className={styles.title}>
					{titleHref ? (
						<Link href={titleHref} className={styles.title_link}>
							{titleContent}
						</Link>
					) : (
						titleContent
					)}
				</h2>
				{/* Rendered even when empty, so every header is the same height with or without one. */}
				{!hideSubtitle && (
					<p
						className={styles.subtitle}
						aria-hidden={subtitle ? undefined : true}>
						{subtitle}
					</p>
				)}
			</div>
			{action}
			{seeAll && (
				<Link href={seeAll.href} className={styles.see_all}>
					{seeAll.label}
					<InlineChevron />
				</Link>
			)}
		</div>
	);
}
