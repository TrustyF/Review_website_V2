"use client";
import { useEffect, useRef } from "react";
import { Clickable } from "@/components/ui/clickable";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { settleConfirm, useConfirmStore } from "./confirm-store";
import styles from "./confirm-dialog.module.sass";

// Mounted once in app/layout.tsx; opened with confirmDialog(). Admin-only callers, so English.
export function ConfirmDialog() {
	const request = useConfirmStore((s) => s.request);
	const confirmRef = useRef<HTMLDivElement>(null);

	useScrollLock(request !== null);

	useEffect(() => {
		if (!request) return;
		confirmRef.current?.focus({ preventScroll: true });
		// Capture phase, so the modal underneath doesn't also close on this Escape.
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key !== "Escape") return;
			e.preventDefault();
			e.stopImmediatePropagation();
			settleConfirm(false);
		}
		window.addEventListener("keydown", handleKeyDown, true);
		return () => window.removeEventListener("keydown", handleKeyDown, true);
	}, [request]);

	if (!request) return null;

	return (
		<div
			className={styles.backdrop}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) settleConfirm(false);
			}}>
			<div
				className={styles.panel}
				role="alertdialog"
				aria-modal="true"
				aria-describedby="confirm-dialog-message">
				<p id="confirm-dialog-message" className={styles.message}>
					{request.message}
				</p>
				<div className={styles.actions}>
					<Clickable
						className={styles.cancel}
						onClick={() => settleConfirm(false)}>
						Cancel
					</Clickable>
					<Clickable
						ref={confirmRef}
						className={styles.confirm}
						data-danger={request.danger}
						onClick={() => settleConfirm(true)}>
						{request.confirmLabel}
					</Clickable>
				</div>
			</div>
		</div>
	);
}
