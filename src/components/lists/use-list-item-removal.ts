"use client";
import { useState } from "react";
import { removeMediaFromList } from "@/components/lists/list-actions";
import { showError } from "@/components/ui/notice/notice-store";

// Shared by TierList and ListMediaView: removes one item and tracks which one's mid-removal so its button can disable itself.
export function useListItemRemoval(listId: number) {
	const [removingId, setRemovingId] = useState<number | null>(null);

	async function handleRemove(mediaId: number) {
		setRemovingId(mediaId);
		try {
			await removeMediaFromList(listId, mediaId);
		} catch {
			// Admin-only, so English like the rest of the admin UI.
			showError("Couldn't remove it from the list. Try again.");
		} finally {
			setRemovingId(null);
		}
	}

	return { removingId, handleRemove };
}
