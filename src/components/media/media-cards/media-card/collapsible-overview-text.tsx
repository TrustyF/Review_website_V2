"use client";
import { useEffect, useRef, useState } from "react";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./review.module.sass";

// Keep in step with .overview_clamped.
const CLAMPED_LINES = 4;

// Clamped to a few lines with a toggle, unless that would only hide one line.
export function CollapsibleOverviewText({ text }: { text: string }) {
	const dict = useDictionary();
	const textRef = useRef<HTMLParagraphElement>(null);
	const [expanded, setExpanded] = useState(false);
	// Null until measured: clamped, but without a toggle.
	const [isLong, setIsLong] = useState<boolean | null>(null);
	const isClamped = isLong !== false && !expanded;

	useEffect(() => {
		const el = textRef.current;
		if (!el) return;
		const observer = new ResizeObserver(() => {
			// scrollHeight is the full text's height, clamped or not.
			const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight);
			const lines = Math.round(el.scrollHeight / lineHeight);
			setIsLong(lines > CLAMPED_LINES + 1);
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	return (
		<>
			<p
				ref={textRef}
				className={`${styles.overview_text} ${isClamped ? styles.overview_clamped : ""}`}>
				{text}
			</p>
			{isLong && (
				<Clickable
					className={styles.overview_toggle}
					aria-expanded={expanded}
					onClick={() => setExpanded((v) => !v)}>
					{expanded ? dict.castPhotos.showLess : dict.mediaDetail.showAll}
				</Clickable>
			)}
		</>
	);
}
