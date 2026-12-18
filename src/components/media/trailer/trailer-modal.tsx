"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useOutsideClick } from "@/lib/use-outside-click";
import { useScrollLock } from "@/lib/use-scroll-lock";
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
	const playerRef = useRef<HTMLDivElement>(null);
	const closeRef = useRef<HTMLDivElement>(null);
	const label = `${dict.mediaDetail.trailer} – ${title}`;

	useOutsideClick(playerRef, onClose, { escapeToo: true });

	useScrollLock();
	useEffect(() => {
		closeRef.current?.focus({ preventScroll: true });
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
				ref={playerRef}
				role="dialog"
				aria-modal="true"
				aria-label={label}
				className={styles.player}>
				<Clickable
					ref={closeRef}
					className={styles.close_button}
					aria-label={dict.common.close}
					onClick={onClose}>
					<X size={18} />
				</Clickable>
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
