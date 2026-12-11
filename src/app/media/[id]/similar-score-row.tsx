"use client";
import { OneRowMediaGrid } from "@/components/media/media-grids/one-row-media-grid/one-row-media-grid";
import { SimilarScoreOverlay } from "@/components/media/similar-score/similar-score-overlay";
import type { SimilarItem } from "./similar-media";

// Dev-only: the similar row plus each card's ranking points.
export function SimilarScoreRow({ items }: { items: SimilarItem[] }) {
	const scores = new Map(items.map((i) => [i.media.id, i.score]));
	return (
		<OneRowMediaGrid
			items={items.map((i) => i.media)}
			renderOverlay={(item) => (
				<SimilarScoreOverlay score={scores.get(item.id)} />
			)}
		/>
	);
}
