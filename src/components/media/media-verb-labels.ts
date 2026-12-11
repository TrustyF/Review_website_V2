import type { MediaKind } from "@/lib/media-kind";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

// "Watched on 12 Jan 2026", "Read on ...", "Played on ..." — full phrases per type/locale
// (not composed from a bare verb + " on"), since word order isn't the same across languages.
export function watchedOnLabel(type: MediaKind, dict: Dictionary): string {
	return dict.mediaVerb.onLabel[type];
}

// "Rewatched on ...", "Reread on ...", "Replayed on ..." — the change-log milestone label.
export function rewatchedOnLabel(type: MediaKind, dict: Dictionary): string {
	return dict.mediaVerb.rewatchedOnLabel[type];
}

// "Rewatched", "Reread", "Replayed" — the activity feed's bare action verb.
export function rewatchedVerb(type: MediaKind, dict: Dictionary): string {
	return dict.mediaVerb.rewatchedVerb[type];
}

// "Recently watched", "Recently read", "Recently played" — home page section titles.
export function recentlyWatchedTitle(
	type: MediaKind,
	dict: Dictionary,
): string {
	return dict.mediaVerb.recentlyLabel[type];
}

// "Mark as watched"/"Mark as read"/"Mark as played" — the per-user watched toggle's label.
export function markAsWatchedLabel(type: MediaKind, dict: Dictionary): string {
	return dict.mediaVerb.markAsLabel[type];
}

// "Unmark as watched"/"Unmark as read"/"Unmark as played" — multi-select's reverse action.
export function unmarkAsWatchedLabel(
	type: MediaKind,
	dict: Dictionary,
): string {
	return dict.mediaVerb.unmarkLabel[type];
}

// "Already watched"/"Already read"/"Already played" — the toggle's active-state label.
export function alreadyWatchedLabel(type: MediaKind, dict: Dictionary): string {
	return dict.mediaVerb.alreadyLabel[type];
}
