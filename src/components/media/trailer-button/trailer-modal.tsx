"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useOutsideClick } from "@/lib/use-outside-click";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import styles from "./trailer-modal.module.sass";

type Props = {
	trailerKey: string;
	title: string;
	onClose: () => void;
};

export function TrailerModal({ trailerKey, title, onClose }: Props) {
	const dict = useDictionary();
	const locale = useLocale();
	const panelRef = useRef<HTMLDivElement>(null);
	const closeRef = useRef<HTMLDivElement>(null);
	const label = `${dict.mediaDetail.trailer} – ${title}`;

	useOutsideClick(panelRef, onClose, { escapeToo: true });

	// <html> is the real scroller (body only has min-height), so both need locking.
	useEffect(() => {
		closeRef.current?.focus({ preventScroll: true });
		const html = document.documentElement;
		const previousHtmlOverflow = html.style.overflow;
		const previousBodyOverflow = document.body.style.overflow;
		html.style.overflow = "hidden";
		document.body.style.overflow = "hidden";
		return () => {
			html.style.overflow = previousHtmlOverflow;
			document.body.style.overflow = previousBodyOverflow;
		};
	}, []);

	const params = new URLSearchParams({
		autoplay: "1",
		rel: "0",
		playsinline: "1",
		hl: locale,
	});

	return (
		<div className={styles.backdrop}>
			<div
				ref={panelRef}
				role="dialog"
				aria-modal="true"
				aria-label={label}
				className={styles.panel}>
				<div className={styles.header}>
					<span className={styles.title}>{title}</span>
					<Clickable
						ref={closeRef}
						className={styles.close_button}
						aria-label={dict.common.close}
						onClick={onClose}>
						<X size={18} />
					</Clickable>
				</div>
				<iframe
					className={styles.video}
					src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailerKey)}?${params}`}
					title={label}
					allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
					allowFullScreen
				/>
			</div>
		</div>
	);
}
