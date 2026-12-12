import { useState } from "react";
import type { MediaCardRecord } from "@/components/media/types";
import { posterRatioFor } from "@/components/media/poster-ratio";
import { MediaPoster } from "@/components/media/primitives/poster";
import { EditImagePopover } from "@/components/media/media-management/media-detail-inline-editor/edit-image-popover";
import { useImageEditPopover } from "@/components/media/media-management/media-detail-inline-editor/use-image-edit-popover";
import { getAlternativePosters } from "@/components/media/media-management/media-editor/media-image-actions";
import { Clickable } from "@/components/ui/clickable";
import styles from "../media-editor-modal.module.sass";

type Props = {
	media: MediaCardRecord;
	// Preview of a picked alternative, or a pasted URL; at most one is set.
	pickedSrc: string | null;
	pastedSrc: string | null;
	// previewSrc is null for a pasted URL, which has no proxied preview until it's saved.
	onStage: (path: string, previewSrc: string | null) => void;
	onUndo: () => void;
};

// The editor's poster: click to open the same picker as the media page.
export function PosterField({
	media,
	pickedSrc,
	pastedSrc,
	onStage,
	onUndo,
}: Props) {
	const ratio = posterRatioFor(media.type);
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const failed = pastedSrc !== null && pastedSrc === failedSrc;
	// Destructured: react-hooks treats every read off an object holding a ref as a ref access.
	const {
		src,
		containerRef,
		isOpen,
		setIsOpen,
		urlInput,
		setUrlInput,
		pick,
		submitUrl,
		close,
	} = useImageEditPopover({
		initialSrc: media.posterSrc,
		stagedSrc: pickedSrc,
		onStage,
	});

	return (
		<>
			<div ref={containerRef}>
				<Clickable
					className={styles.poster_button}
					title="Change poster"
					aria-label="Change poster"
					aria-expanded={isOpen}
					onClick={() => setIsOpen((v) => !v)}>
					{pastedSrc ? (
						// Plain <img>: a pasted URL's host isn't allowlisted until it's saved.
						// eslint-disable-next-line @next/next/no-img-element
						<img
							src={pastedSrc}
							alt=""
							className={styles.pasted_poster}
							style={{ aspectRatio: ratio }}
							onError={() => setFailedSrc(pastedSrc)}
						/>
					) : (
						<MediaPoster
							src={src}
							title={media.title}
							ratio={ratio}
							fade={false}
						/>
					)}
				</Clickable>

				{isOpen && (
					<EditImagePopover
						title="Change poster"
						draft={media}
						fetchOptions={getAlternativePosters}
						onPick={pick}
						altText="Alternative poster option"
						errorText="Couldn't load alternative posters. Try again later."
						optionAspectRatio={undefined}
						urlInput={urlInput}
						onUrlInputChange={setUrlInput}
						onSubmitUrl={submitUrl}
						onClose={close}
					/>
				)}
			</div>
			{(pickedSrc || pastedSrc) && (
				<div className={styles.poster_status}>
					<span className={failed ? styles.error : styles.hint}>
						{failed ? "This image doesn't load" : "Applies when you save"}
					</span>
					<Clickable className={styles.poster_undo} onClick={onUndo}>
						Undo
					</Clickable>
				</div>
			)}
		</>
	);
}
