"use client";
import { useEffect } from "react";

// Stops the page behind a full-screen modal from scrolling while the caller is mounted.
// Body has min-height not height, so <html> is the real scroller; both need locking.
export function useScrollLock() {
	useEffect(() => {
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
}
