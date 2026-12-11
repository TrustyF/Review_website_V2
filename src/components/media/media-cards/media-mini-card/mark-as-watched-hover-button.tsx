"use client";
import type { MediaKind } from "@/lib/media-kind";
import { Eye } from "lucide-react";
import { useSession } from "next-auth/react";
import { useWatched } from "@/components/watched/watched-context";
import { Clickable } from "@/components/ui/clickable";
import { Tooltip } from "@/components/ui/tooltip";
import {
	alreadyWatchedLabel,
	markAsWatchedLabel,
} from "@/components/media/media-verb-labels";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./media-hover-badge.module.sass";

type Props = {
	mediaId: number;
	type: MediaKind;
	className?: string | undefined;
};

// Quick toggle for media cards in a grid; signed-out visitors never see this.
// Reads/writes through WatchedProvider so every card for the same media stays in sync.
export function MarkAsWatchedHoverButton({ mediaId, type, className }: Props) {
	const dict = useDictionary();
	const { data: session } = useSession();
	const { isWatched, toggle } = useWatched();

	if (!session?.user?.id) return null;

	const watched = isWatched(mediaId);
	const label = watched
		? alreadyWatchedLabel(type, dict)
		: markAsWatchedLabel(type, dict);

	return (
		<Tooltip content={label} className={styles.trigger}>
			<Clickable
				className={className ? `${styles.badge} ${className}` : styles.badge}
				aria-pressed={watched}
				aria-label={label}
				onClick={() => toggle(mediaId)}>
				<Eye size={16} />
			</Clickable>
		</Tooltip>
	);
}
