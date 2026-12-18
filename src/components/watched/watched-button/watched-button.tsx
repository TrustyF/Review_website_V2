"use client";
import type { MediaKind } from "@/lib/media-kind";
import { Eye } from "lucide-react";
import { useWatched } from "@/components/watched/watched-context";
import { MediaActionButton } from "@/components/media/media-action-button/media-action-button";
import { Tip } from "@/components/tips/tip/tip";
import {
	alreadyWatchedLabel,
	markAsWatchedLabel,
} from "@/components/media/media-verb-labels";
import { useDictionary } from "@/lib/i18n/i18n-context";

type Props = {
	mediaId: number;
	type: MediaKind;
	initialIsWatched: boolean;
	className?: string | undefined;
};

// Signed-out visitors never see this; only rendered when there's a session.
export function WatchedButton({
	mediaId,
	type,
	initialIsWatched,
	className,
}: Props) {
	const dict = useDictionary();
	// Shared context (not local state) so marking watched also clears the watchlist button.
	const watched = useWatched();
	const isWatched = watched.ready
		? watched.isWatched(mediaId)
		: initialIsWatched;

	const label = isWatched
		? alreadyWatchedLabel(type, dict)
		: markAsWatchedLabel(type, dict);

	return (
		<Tip id="watched" text={dict.tips.watched} after="watchlist">
			<MediaActionButton
				icon={<Eye size={16} />}
				label={label}
				pressed={isWatched}
				disabled={!watched.ready}
				className={className}
				onClick={() => watched.toggle(mediaId)}
			/>
		</Tip>
	);
}
