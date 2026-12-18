import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import { useAsyncAction } from "@/lib/use-async-action";
import { resolveReviewImageUrl } from "@/components/media/media-management/media-editor/review-image-actions";
import {
	formatBytes,
	HEAVY_IMAGE_BYTES,
} from "@/app/dev/image-crop/crop-shapes";
import { REVIEW_MARKUP_REGEX } from "@/components/media/media-cards/media-card/review-body-syntax";
import { Clickable } from "@/components/ui/clickable";
import { countWords, wordsLabel } from "./count-words";
import editorStyles from "../media-editor-modal.module.sass";
import styles from "./review-body-modal.module.sass";
import { confirmDialog } from "@/components/ui/confirm-dialog/confirm-store";

type Props = {
	label: string;
	text: string;
	setText: Dispatch<SetStateAction<string>>;
	readOnly: boolean;
	// Owns the reviews/images/<mediaId>/ dir pasted crops are copied into.
	mediaId: number;
};

// One language's text with its markup toolbar. Give it a key per language so undo history isn't shared.
export function ReviewTextColumn({
	label,
	text,
	setText,
	readOnly,
	mediaId,
}: Props) {
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	// Wraps the current selection in before/after, or inserts a placeholder if nothing's selected.
	function wrapSelection(
		textarea: HTMLTextAreaElement,
		before: string,
		after: string,
		placeholder: string,
	) {
		const { selectionStart, selectionEnd } = textarea;
		const selected = text.slice(selectionStart, selectionEnd) || placeholder;
		const newText =
			text.slice(0, selectionStart) +
			before +
			selected +
			after +
			text.slice(selectionEnd);
		setText(newText);

		// The re-render from onChange hasn't landed yet — wait a frame before touching selection.
		requestAnimationFrame(() => {
			textarea.focus();
			const start = selectionStart + before.length;
			textarea.setSelectionRange(start, start + selected.length);
		});
	}

	function handleSpoiler() {
		const textarea = textareaRef.current;
		if (!textarea) return;
		wrapSelection(textarea, "||", "||", "spoiler");
	}

	const imageInsert = useAsyncAction();

	// Inserts open + selected text + close as its own paragraph (blank lines added only where missing),
	// then selects the wrapped text. Functional update, so it's safe after an await.
	function insertBlock(
		textarea: HTMLTextAreaElement,
		selectionStart: number,
		selectionEnd: number,
		open: string,
		close: string,
	) {
		let innerStart = 0;
		let innerLength = 0;
		setText((text) => {
			const start = Math.min(selectionStart, text.length);
			const end = Math.min(selectionEnd, text.length);
			const prefix = text.slice(0, start);
			const suffix = text.slice(end);
			const inner = text.slice(start, end);
			const before =
				prefix === "" || prefix.endsWith("\n\n")
					? ""
					: prefix.endsWith("\n")
						? "\n"
						: "\n\n";
			const after =
				suffix === "" || suffix.startsWith("\n\n")
					? ""
					: suffix.startsWith("\n")
						? "\n"
						: "\n\n";
			innerStart = start + before.length + open.length;
			innerLength = inner.length;
			return `${prefix}${before}${open}${inner}${close}${after}${suffix}`;
		});

		requestAnimationFrame(() => {
			if (!textarea.isConnected) return;
			textarea.focus();
			textarea.setSelectionRange(innerStart, innerStart + innerLength);
		});
	}

	// Inserts [spacer] after the selection, cursor before "]" so " =40" can be typed straight away.
	function handleSpacer() {
		const textarea = textareaRef.current;
		if (!textarea) return;
		const at = textarea.selectionEnd;
		insertBlock(textarea, at, at, "[spacer", "]");
	}

	// Turns the selection into its own centered caption paragraph.
	function handleCenteredCaption() {
		const textarea = textareaRef.current;
		if (!textarea) return;
		const { selectionStart, selectionEnd } = textarea;
		insertBlock(textarea, selectionStart, selectionEnd, "-# ", "");
	}

	// Inserts ![selection](clipboard URL) as its own paragraph; an empty selection leaves the cursor in the alt brackets.
	// A /cropped/ URL is first copied into the media's review-image dir, since crops expire after 24h.
	async function handleImage() {
		const textarea = textareaRef.current;
		if (!textarea) return;
		const { selectionStart, selectionEnd } = textarea;

		await imageInsert.run(
			async () => {
				const input = await readClipboardImageUrl();
				let result = await resolveReviewImageUrl(mediaId, input);
				if ("heavyBytes" in result) {
					const keep = await confirmDialog(
						`This image is ${formatBytes(result.heavyBytes)}, over the ${formatBytes(HEAVY_IMAGE_BYTES)} guideline. Resize it in the crop tool to keep storage down, or insert it anyway?`,
						{ confirmLabel: "Insert anyway" },
					);
					if (!keep) return;
					result = await resolveReviewImageUrl(mediaId, input, true);
				}
				if (!("url" in result)) return;
				const { url } = result;
				// Selection becomes the alt text; the text may have changed while the URL resolved.
				insertBlock(textarea, selectionStart, selectionEnd, "![", `](${url})`);
			},
			(error) =>
				error instanceof ClipboardImageError
					? error.message
					: "Failed to save the image. Try again.",
		);
	}

	const [captionError, setCaptionError] = useState<string | null>(null);

	// Adds a caption to the image under the cursor (else the nearest one before it), or selects its existing caption.
	function handleCaption() {
		const textarea = textareaRef.current;
		if (!textarea) return;
		const cursor = textarea.selectionStart;
		let target: RegExpExecArray | undefined;
		for (const match of text.matchAll(REVIEW_MARKUP_REGEX)) {
			if (match[3] === undefined || match.index > cursor) continue;
			target = match;
		}
		if (!target) {
			setCaptionError("Put the cursor in or after an image first.");
			return;
		}
		setCaptionError(null);
		const end = target.index + target[0].length;
		let start: number;
		let length: number;
		if (target[5] !== undefined) {
			// Existing caption sits just before the closing `")`.
			start = end - 2 - target[5].length;
			length = target[5].length;
		} else {
			const placeholder = "caption";
			setText(
				`${text.slice(0, end - 1)} "${placeholder}"${text.slice(end - 1)}`,
			);
			start = end + 1;
			length = placeholder.length;
		}
		requestAnimationFrame(() => {
			textarea.focus();
			textarea.setSelectionRange(start, start + length);
		});
	}

	function handleLink() {
		const textarea = textareaRef.current;
		if (!textarea) return;
		const url = window.prompt("Link URL:");
		if (!url) return;
		wrapSelection(textarea, "[", `](${url})`, "link text");
	}

	const error = imageInsert.error ?? captionError;

	return (
		<div className={styles.column}>
			<div className={styles.column_header}>
				<span className={editorStyles.label}>{label}</span>
				<div className={styles.toolbar}>
					<Clickable
						className={styles.tool}
						title="Wrap the selected text as a spoiler"
						disabled={readOnly}
						onClick={handleSpoiler}>
						Spoiler
					</Clickable>
					<Clickable
						className={styles.tool}
						title="Turn the selected text into a link"
						disabled={readOnly}
						onClick={handleLink}>
						Link
					</Clickable>
					<Clickable
						className={styles.tool}
						title="Insert the image URL on the clipboard, e.g. a path the crop tool just copied (selected text becomes its description). Add a size and/or caption after the URL: ![alt](url =300x200 &quot;caption&quot;)"
						disabled={readOnly || imageInsert.pending}
						onClick={handleImage}>
						{imageInsert.pending ? "Saving…" : "Image"}
					</Clickable>
					<Clickable
						className={styles.tool}
						title="Add a caption to the image the cursor is in (or the nearest one before it), or select its existing caption"
						disabled={readOnly}
						onClick={handleCaption}>
						Caption
					</Clickable>
					<Clickable
						className={styles.tool}
						title="Turn the selected text into a centered caption, no image needed"
						disabled={readOnly}
						onClick={handleCenteredCaption}>
						Centered caption
					</Clickable>
					<Clickable
						className={styles.tool}
						title="Insert blank vertical space; add =N inside the brackets for N px"
						disabled={readOnly}
						onClick={handleSpacer}>
						Spacer
					</Clickable>
				</div>
			</div>
			<textarea
				ref={textareaRef}
				className={`${styles.box} ${styles.textarea}`}
				aria-label={label}
				value={text}
				onChange={(e) => setText(e.target.value)}
				readOnly={readOnly}
				autoFocus
			/>
			<div className={styles.column_footer}>
				{error ? (
					<span className={editorStyles.error}>{error}</span>
				) : (
					wordsLabel(countWords(text))
				)}
			</div>
		</div>
	);
}

// Clipboard problems get their own message instead of the generic save failure.
class ClipboardImageError extends Error {}

// The Image button's source: whatever URL is on the clipboard, e.g. a path the crop tool just copied.
async function readClipboardImageUrl(): Promise<string> {
	let text: string;
	try {
		text = (await navigator.clipboard.readText()).trim();
	} catch {
		throw new ClipboardImageError(
			"Couldn't read the clipboard. Allow clipboard access and try again.",
		);
	}
	if (!/^(https?:\/\/|\/)\S+$/.test(text)) {
		throw new ClipboardImageError(
			"Copy an image URL (or save a crop) first. The clipboard doesn't hold one.",
		);
	}
	return text;
}
