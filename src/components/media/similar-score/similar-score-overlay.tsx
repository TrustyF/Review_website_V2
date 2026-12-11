import type { SimilarScore } from "@/server/similar/rank-similar";
import styles from "./similar-score-overlay.module.sass";

const CATEGORIES: [keyof SimilarScore, string][] = [
	["genre", "genre"],
	["keywords", "keywords"],
	["people", "people"],
	["language", "language"],
	["country", "country"],
	["era", "era"],
	["rating", "× rating"],
	["difficulty", "× diff"],
	["total", "total"],
];

// Dev-only: a card's per-category ranking points over its poster, for a grid's renderOverlay.
export function SimilarScoreOverlay({
	score,
}: {
	score: SimilarScore | undefined;
}) {
	if (!score) return null;
	return (
		<div className={styles.anchor}>
			<dl className={styles.scores}>
				{CATEGORIES.map(([key, label]) => (
					<div
						key={key}
						className={`${styles.row} ${key === "total" ? styles.total : ""} ${score[key] === 0 ? styles.zero : ""}`}>
						<dt>{label}</dt>
						<dd>{score[key].toFixed(2)}</dd>
					</div>
				))}
			</dl>
		</div>
	);
}
