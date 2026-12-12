import styles from "../media-editor-modal.module.sass";
import { isImageUrl } from "./image-url";

type Props = {
	label: string;
	value: string;
	onChange: (value: string) => void;
};

export function ImageUrlField({ label, value, onChange }: Props) {
	return (
		<label className={styles.field}>
			<span className={styles.label}>{label}</span>
			<input
				type="text"
				className={styles.input}
				placeholder="Paste a URL to replace it"
				value={value}
				onChange={(e) => onChange(e.target.value)}
			/>
			{value.trim() && !isImageUrl(value) && (
				<span className={styles.error}>Not an image link</span>
			)}
		</label>
	);
}
