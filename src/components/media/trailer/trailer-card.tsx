"use client";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { TrailerModal } from "./trailer-modal";
import styles from "./trailer-card.module.sass";

// Evenly rounded corners (stroke + round join), softer than lucide's Play.
function PlayIcon() {
	return (
		<svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true">
			<path
				d="M8 5.5 18.5 12 8 18.5Z"
				fill="currentColor"
				stroke="currentColor"
				strokeWidth={3.5}
				strokeLinejoin="round"
			/>
		</svg>
	);
}

type Props = {
	trailerKey: string;
	title: string;
	// Fills its container instead of the fixed thumbnail width.
	wide?: boolean;
};

export function TrailerCard({ trailerKey, title, wide = false }: Props) {
	const dict = useDictionary();
	const [isOpen, setIsOpen] = useState(false);
	const triggerRef = useRef<HTMLDivElement>(null);
	const label = `${dict.mediaDetail.trailer} – ${title}`;

	const close = useCallback(() => {
		setIsOpen(false);
		triggerRef.current?.focus({ preventScroll: true });
	}, []);

	return (
		<>
			<Clickable
				ref={triggerRef}
				className={`${styles.tile} ${wide ? styles.tile_wide : ""}`}
				aria-label={label}
				onClick={() => setIsOpen(true)}>
				{/* hqdefault always exists; it's 4:3 with baked-in bars that the 16:9 crop hides. */}
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={`https://i.ytimg.com/vi/${encodeURIComponent(trailerKey)}/hqdefault.jpg`}
					alt=""
					loading="lazy"
					className={styles.still}
				/>
				<span className={styles.play}>
					<PlayIcon />
				</span>
			</Clickable>
			{isOpen &&
				createPortal(
					<TrailerModal
						trailerKey={trailerKey}
						title={title}
						onClose={close}
					/>,
					document.body,
				)}
		</>
	);
}
