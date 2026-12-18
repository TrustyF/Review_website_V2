"use client";
import { useEffect } from "react";

// Stops the page behind a full-screen modal from scrolling while mounted and active.
// Body has min-height not height, so <html> is the real scroller; both need locking.
export function useScrollLock(active = true) {
	useEffect(() => {
		if (!active) return;
		const html = document.documentElement;
		const previousHtmlOverflow = html.style.overflow;
		const previousBodyOverflow = document.body.style.overflow;
		html.style.overflow = "hidden";
		document.body.style.overflow = "hidden";
		return () => {
			html.style.overflow = previousHtmlOverflow;
			document.body.style.overflow = previousBodyOverflow;
		};
	}, [active]);
}
