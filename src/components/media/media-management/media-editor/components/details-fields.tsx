import type { MovieFormat } from "@prisma/client";
import type { MediaRecord } from "@/components/media/types";
import { StarIcon } from "@/components/media/icons/star-icon";
import { updateMovieFormat } from "@/components/media/media-management/media-editor/media-editor-actions";
import { Clickable } from "@/components/ui/clickable";
import { errorMessageOr, useAsyncAction } from "@/lib/use-async-action";
import styles from "../media-editor-modal.module.sass";
import { CollectionField } from "./collection-field";
import { toDateInput } from "./date-input";
import { OptionPills } from "./option-pills";

const FORMATS: { value: MovieFormat; label: string }[] = [
	{ value: "FILM", label: "Film" },
	{ value: "SHORT", label: "Short" },
	{ value: "DOCUMENTARY", label: "Documentary" },
	{ value: "STAGE", label: "Stage recording" },
];

export type DetailsPatch = Partial<
	Pick<
		MediaRecord,
		| "title"
		| "overview"
		| "releaseDate"
		| "isAdult"
		| "publicRating"
		| "trailerKey"
		| "trailerKeyFr"
	>
>;

type Props = {
	draft: MediaRecord;
	onPatch: (patch: DetailsPatch) => void;
	onFormatSaved: (format: MovieFormat) => void;
};

// Normally filled by a provider's ingest; editable for titles with no match or a wrong one.
export function DetailsFields({ draft, onPatch, onFormatSaved }: Props) {
	const formatChange = useAsyncAction();

	async function handleFormatChange(format: MovieFormat) {
		await formatChange.run(async () => {
			await updateMovieFormat(draft.id, format);
			onFormatSaved(format);
		}, errorMessageOr("Failed to update format."));
	}

	return (
		<section className={styles.section}>
			<h2 className={styles.section_title}>Details</h2>

			<label className={styles.field}>
				<span className={styles.label}>Title</span>
				<input
					type="text"
					className={styles.input}
					value={draft.title}
					onChange={(e) => onPatch({ title: e.target.value })}
				/>
			</label>
			<label className={styles.field}>
				<span className={styles.label}>Overview</span>
				<textarea
					className={styles.textarea}
					value={draft.overview ?? ""}
					onChange={(e) => onPatch({ overview: e.target.value || null })}
				/>
			</label>

			<div className={styles.row}>
				<label className={styles.field}>
					<span className={styles.label}>Release date</span>
					<input
						type="date"
						className={styles.input_date}
						value={toDateInput(draft.releaseDate)}
						onChange={(e) =>
							onPatch({
								releaseDate: e.target.value ? new Date(e.target.value) : null,
							})
						}
					/>
				</label>
				<label className={styles.field}>
					<span className={styles.label}>Public rating</span>
					<span className={styles.with_icon}>
						<input
							type="number"
							min={0}
							max={10}
							step="any"
							className={styles.input_number}
							value={draft.publicRating ?? ""}
							onChange={(e) =>
								onPatch({
									publicRating:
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
					aria-pressed={draft.isAdult}
					data-active={draft.isAdult}
					onClick={() => onPatch({ isAdult: !draft.isAdult })}>
					18+
				</Clickable>
			</div>

			{(draft.type === "MOVIE" || draft.type === "SHORT") && (
				<div className={styles.field} role="group" aria-label="Format">
					<span className={styles.label}>
						Format <span className={styles.label_note}>· saves right away</span>
					</span>
					<OptionPills
						options={FORMATS}
						value={draft.movie.format ?? "FILM"}
						onChange={handleFormatChange}
						disabled={formatChange.pending}
					/>
					{formatChange.error && (
						<span className={styles.error}>{formatChange.error}</span>
					)}
				</div>
			)}

			<CollectionField mediaId={draft.id} />
		</section>
	);
}
