import type { MediaKind } from "@/lib/media-kind";
import { CSSProperties } from "react";
import { MediaCardRecord } from "@/components/media/types";
import {
	ImageOptionsPage,
	ImagePicker,
	PickableImage,
} from "@/components/media/media-management/media-editor/components/image-picker";
import styles from "./edit-image-popover.module.sass";
import { Clickable } from "@/components/ui/clickable";

type Props = {
	title: string;
	draft: MediaCardRecord;
	fetchOptions: (
		externalId: string,
		type: MediaKind,
		offset: number,
		limit: number,
	) => Promise<ImageOptionsPage>;
	onPick: (image: PickableImage) => void;
	altText: string;
	errorText: string;
	// Not `?:` — exactOptionalPropertyTypes rejects forwarding a possibly-undefined value
	// through a truly optional prop, so every caller passes this explicitly.
	optionAspectRatio: string | undefined;
	urlInput: string;
	onUrlInputChange: (value: string) => void;
	// Stages the pasted URL into the page-level draft and closes, same as picking a grid option.
	onSubmitUrl: () => void;
	onClose: () => void;
	// Overrides the default absolute/top/left anchoring — PosterQuickEditButton computes a fixed
	// spot next to the card that opened it, since a card grid has no single sensible anchor point.
	style?: CSSProperties | undefined;
};

// The part shared between PosterEditTrigger/BannerEditTrigger — a picker grid plus a
// paste-a-URL fallback; only what's being edited differs between the two callers.
export function EditImagePopover({
	title,
	draft,
	fetchOptions,
	onPick,
	altText,
	errorText,
	optionAspectRatio,
	urlInput,
	onUrlInputChange,
	onSubmitUrl,
	onClose,
	style,
}: Props) {
	const trimmedUrl = urlInput.trim();

	return (
		<div className={styles.popover} style={style}>
			<div className={styles.header}>
				{title}
				<Clickable
					className={styles.close}
					onClick={onClose}
					aria-label="Close">
					×
				</Clickable>
			</div>

			<ImagePicker
				key={draft.id}
				draft={draft}
				fetchOptions={fetchOptions}
				onPick={onPick}
				altText={altText}
				errorText={errorText}
				optionAspectRatio={optionAspectRatio}
			/>

			<div className={styles.url_row}>
				<input
					type="text"
					className={styles.url_input}
					placeholder="Paste a URL…"
					value={urlInput}
					onChange={(e) => onUrlInputChange(e.target.value)}
				/>
				<Clickable className={styles.use_button} onClick={onSubmitUrl}>
					Use
				</Clickable>
			</div>

			{trimmedUrl && (
				// Plain <img>: pasted URL can be any host, only proxied/cached once published.
				// eslint-disable-next-line @next/next/no-img-element
				<img src={trimmedUrl} alt="" className={styles.url_preview} />
			)}
		</div>
	);
}
