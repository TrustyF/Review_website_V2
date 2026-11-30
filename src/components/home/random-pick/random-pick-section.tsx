import type { MediaRecord } from "@/components/media/types";
import { RandomPickCard } from "./random-pick-card";

type Props = {
	// Media already shown in sections above, never picked here.
	excludeIds: Promise<number[]>;
	// Loaded by the page (loadRandomPicks), so rows below can skip these too.
	picks: Promise<MediaRecord[]>;
};

// Fresh picks on every request; RandomPickCard re-rolls client-side via fetchRandomPicks.
export async function RandomPickSection({ excludeIds, picks }: Props) {
	const [sectionIds, initial] = await Promise.all([excludeIds, picks]);
	if (initial.length === 0) return null;
	return <RandomPickCard initial={initial} excludeIds={sectionIds} />;
}
