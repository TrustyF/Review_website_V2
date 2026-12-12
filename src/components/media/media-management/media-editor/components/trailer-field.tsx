import { parseYoutubeId } from "@/lib/youtube";
import styles from "../media-editor-modal.module.sass";

type Props = {
	label: string;
	// Raw text while editing; the modal reduces it to a video id on save.
	value: string | null;
	onChange: (value: string | null) => void;
};

export function TrailerField({ label, value, onChange }: Props) {
	const key = value ? parseYoutubeId(value) : null;

	return (
		<div className={styles.field}>
			<label className={styles.field}>
				<span className={styles.label}>{label}</span>
				<input
					type="text"
					className={styles.input}
					placeholder="YouTube link"
					value={value ?? ""}
					onChange={(e) => onChange(e.target.value || null)}
				/>
			</label>
			{key && (
				<a
					href={`https://www.youtube.com/watch?v=${key}`}
					target="_blank"
					rel="noopener noreferrer"
					title="Watch on YouTube">
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={`https://i.ytimg.com/vi/${key}/mqdefault.jpg`}
						alt=""
						className={styles.preview}
					/>
				</a>
			)}
			{value?.trim() && !key && (
				<span className={styles.error}>Not a YouTube link</span>
			)}
		</div>
	);
}
