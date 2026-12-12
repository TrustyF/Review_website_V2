import type { PublicReview } from "@/components/media/types";
import { HeartIcon } from "@/components/media/icons/heart-icon";
import { StarIcon } from "@/components/media/icons/star-icon";
import { logRewatch } from "@/components/media/media-management/media-editor/media-editor-actions";
import { Clickable } from "@/components/ui/clickable";
import { useAsyncAction } from "@/lib/use-async-action";
import { useState } from "react";
import styles from "../media-editor-modal.module.sass";
import { countWords, wordsLabel } from "./count-words";
import { toDateInput } from "./date-input";
import { OptionPills } from "./option-pills";

const DIFFICULTIES = [
	{ value: 0, label: "None" },
	{ value: 1, label: "Medium" },
	{ value: 2, label: "Hard" },
] as const;

type Props = {
	mediaId: number;
	review: PublicReview | null;
	onPatch: (patch: Partial<PublicReview>) => void;
	onEditBody: () => void;
};

function describeBody(review: PublicReview | null): string {
	const words = countWords(review?.body);
	if (words === 0) return "Nothing written yet";
	const french = review?.bodyFr?.trim() ? "French done" : "no French yet";
	return `${wordsLabel(words)}, ${french}`;
}

export function ReviewFields({ mediaId, review, onPatch, onEditBody }: Props) {
	// Its own request: logging a rewatch neither saves nor waits on the draft.
	const rewatch = useAsyncAction();
	const [rewatchLogged, setRewatchLogged] = useState(false);

	async function handleLogRewatch() {
		await rewatch.run(async () => {
			await logRewatch(mediaId);
			setRewatchLogged(true);
		}, "Failed to log rewatch. Try again.");
	}

	const isLiked = review?.liked ?? false;

	return (
		<section className={styles.section}>
			<h2 className={styles.section_title}>Review</h2>

			<div className={styles.row}>
				<label className={styles.field}>
					<span className={styles.label}>Rating</span>
					<span className={styles.with_icon}>
						<input
							type="number"
							min={0}
							max={10}
							step={0.5}
							className={styles.input_number}
							value={review?.rating ?? ""}
							onChange={(e) =>
								onPatch({
									// min/max only bind the spinner arrows, not typed values.
									rating:
										e.target.value === ""
											? null
											: Math.min(10, Math.max(0, Number(e.target.value))),
								})
							}
						/>
						<StarIcon />
					</span>
				</label>
				<Clickable
					className={styles.pill}
					aria-pressed={isLiked}
					data-active={isLiked}
					onClick={() => onPatch({ liked: !isLiked })}>
					<HeartIcon
						size={13}
						style={isLiked ? undefined : { color: "var(--accent1)" }}
					/>
					Liked
				</Clickable>
				<div className={styles.field} role="group" aria-label="Difficulty">
					<span className={styles.label}>Difficulty</span>
					<OptionPills
						options={DIFFICULTIES}
						value={(review?.difficulty ?? 0) as 0 | 1 | 2}
						onChange={(difficulty) => onPatch({ difficulty })}
					/>
				</div>
			</div>
			{review && review.rating === null && (
				<span className={styles.hint}>
					Add a rating, a review can&apos;t be saved without one.
				</span>
			)}

			<div className={styles.row}>
				<label className={styles.field}>
					<span className={styles.label}>Watched on</span>
					<input
						type="date"
						className={styles.input_date}
						value={toDateInput(review?.createDate)}
						onChange={(e) =>
							e.target.value &&
							onPatch({ createDate: new Date(e.target.value) })
						}
					/>
				</label>
				<div className={styles.field}>
					<span className={styles.label}>
						Rewatch{" "}
						<span className={styles.label_note}>· saves right away</span>
					</span>
					<Clickable
						className={styles.button}
						disabled={rewatch.pending || rewatchLogged}
						onClick={handleLogRewatch}>
						{rewatchLogged
							? "Logged"
							: rewatch.pending
								? "Logging…"
								: "Log today"}
					</Clickable>
				</div>
			</div>
			{rewatch.error && <span className={styles.error}>{rewatch.error}</span>}

			<div className={styles.field}>
				<span className={styles.label}>Text</span>
				<div className={styles.with_icon}>
					<Clickable className={styles.button} onClick={onEditBody}>
						{review?.body?.trim() ? "Edit text" : "Write text"}
					</Clickable>
					<span className={styles.hint}>{describeBody(review)}</span>
				</div>
			</div>
		</section>
	);
}
