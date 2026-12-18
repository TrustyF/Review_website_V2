"use client";
import { useIsAdmin } from "@/lib/use-is-admin";
import { useIsMobileViewport } from "@/lib/use-is-mobile-viewport";

// Gate for admin editing UI: mobile admin edits are intentionally unsupported.
export function useIsDesktopAdmin(): boolean {
	const isAdmin = useIsAdmin();
	const isMobileViewport = useIsMobileViewport();
	return isAdmin && !isMobileViewport;
}
