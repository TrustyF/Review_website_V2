"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { useScrollLock } from "@/lib/use-scroll-lock";
import styles from "./review-image-lightbox.module.sass";

type Props = {
	url: string;
	alt: string;
	onClose: () => void;
};

// Full-screen view of a review image; any click or Escape closes it.
export function ReviewImageLightbox({ url, alt, onClose }: Props) {
	const dict = useDictionary();
	const closeRef = useRef<HTMLDivElement>(null);
	useScrollLock();

	useEffect(() => {
		closeRef.current?.focus({ preventScroll: true });
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key !== "Escape") return;
			e.preventDefault();
			onClose();
		}
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [onClose]);

	// Portaled so a transformed ancestor can't trap the fixed backdrop.
	return createPortal(
		<div
			className={styles.backdrop}
			role="dialog"
			aria-modal="true"
			aria-label={alt || undefined}
			onClick={onClose}>
			<Clickable
				ref={closeRef}
				className={styles.close_button}
				aria-label={dict.common.close}
				onClick={onClose}>
				<X size={18} />
			</Clickable>
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img src={url} alt={alt} className={styles.image} />
		</div>,
		document.body,
	);
}
