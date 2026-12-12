import { useState } from "react";
import styles from "../media-editor-modal.module.sass";

type Props = {
	src: string;
	className: string | undefined;
};

// Preview of a pasted URL. Plain <img>: the host isn't allowlisted until it's saved.
// Give it key={src} so a failed load doesn't stick to the next URL.
export function PastedImage({ src, className }: Props) {
	const [failed, setFailed] = useState(false);
	return (
		<>
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img
				src={src}
				alt=""
				className={className}
				onError={() => setFailed(true)}
			/>
			<span className={failed ? styles.error : styles.hint}>
				{failed ? "This image doesn't load" : "Applies when you save"}
			</span>
		</>
	);
}
