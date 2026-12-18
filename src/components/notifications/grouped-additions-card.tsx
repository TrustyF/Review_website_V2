"use client";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { Link } from "@/components/ui/link";
import styles from "./grouped-additions-card.module.sass";

type Props = {
	index: number;
	href: string;
	unread: boolean;
	onRead?: (() => void) | undefined;
	// Header image: a poster (fixed column, taller row) or a 16:9 list thumbnail.
	image: ReactNode;
	imageShape: "poster" | "banner";
	title: string;
	date: string;
	caption: string;
	// The grouped items under the connector, and the grid's minimum column width.
	items: ReactNode;
	itemMinWidth: string;
};

// Same-day group card for the notification and activity feeds: a header row, then its items under an "L" connector.
export function GroupedAdditionsCard({
	index,
	href,
	unread,
	onRead,
	image,
	imageShape,
	title,
	date,
	caption,
	items,
	itemMinWidth,
}: Props) {
	return (
		<li
			className={`${styles.card} ${unread ? styles.unread : ""}`}
			style={{ "--stagger-index": index } as CSSProperties}>
			<Link
				href={href}
				className={styles.card_link}
				{...(unread ? { onMouseEnter: () => onRead?.() } : {})}>
				<div className={styles.header} data-shape={imageShape}>
					{image}
					<div className={styles.content}>
						<div className={styles.title_row}>
							<span className={styles.title}>{title}</span>
							<span className={styles.date}>{date}</span>
						</div>
						<span className={styles.caption}>{caption}</span>
					</div>
				</div>
				<div className={styles.items_wrap}>
					<svg
						className={styles.connector}
						aria-hidden="true"
						viewBox="0 0 20 24"
						fill="none">
						<path
							d="M1 0 V18 H20"
							stroke="currentColor"
							strokeWidth={1}
							strokeDasharray="5 2.6"
						/>
					</svg>
					<div
						className={styles.items}
						style={{ "--item-min": itemMinWidth } as CSSProperties}>
						{items}
					</div>
				</div>
			</Link>
			{unread && <span className={styles.unread_dot} aria-hidden="true" />}
		</li>
	);
}

export function AdditionsPoster({ src }: { src: string }) {
	return (
		<Image className={styles.poster} src={src} alt="" width={93} height={140} />
	);
}

export function AdditionsListThumb({
	src,
	title,
}: {
	src: string | null;
	title: string;
}) {
	return src ? (
		// eslint-disable-next-line @next/next/no-img-element -- arbitrary pasted URL, same as list-preview-card.tsx
		<img src={src} alt="" className={styles.list_thumb} />
	) : (
		<div className={styles.list_thumb_placeholder}>{title.charAt(0)}</div>
	);
}
