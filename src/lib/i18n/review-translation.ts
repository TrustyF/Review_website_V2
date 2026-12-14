import { REVIEW_MARKUP_REGEX } from "@/components/media/media-cards/media-card/review-body-syntax";
import { FRENCH_STYLE_RULES } from "@/lib/i18n/french-style";

// Shared by the review editor's translate action and the model-comparison dev script.

// Unlike review-ai-actions.ts's extractMarkup, keeps span text inline (sentinel-wrapped) so
// translation reaches it. URLs are pulled out entirely, never shown to the model.
export const SPOILER_OPEN = "⟦SPOILER_OPEN⟧";
export const SPOILER_CLOSE = "⟦SPOILER_CLOSE⟧";
const LINK_OPEN = "⟦LINK_OPEN⟧";
const LINK_CLOSE_PREFIX = "⟦LINK_CLOSE";
const LINK_CLOSE_REGEX = new RegExp(
	`${LINK_OPEN}([\\s\\S]*?)${LINK_CLOSE_PREFIX}(\\d+)⟧`,
	"g",
);
// Same shape as links; the pair wraps the alt text (may be empty), then the caption after IMAGE_CAPTION if any.
const IMAGE_OPEN = "⟦IMAGE_OPEN⟧";
const IMAGE_CAPTION = "⟦IMAGE_CAPTION⟧";
const IMAGE_CLOSE_PREFIX = "⟦IMAGE_CLOSE";
const IMAGE_CLOSE_REGEX = new RegExp(
	`${IMAGE_OPEN}([\\s\\S]*?)${IMAGE_CLOSE_PREFIX}(\\d+)⟧`,
	"g",
);

// Standalone token for markup restored verbatim (spacers); its index points into `urls` too.
const KEEP_PREFIX = "⟦KEEP";
const KEEP_REGEX = new RegExp(`${KEEP_PREFIX}(\\d+)⟧`, "g");
// Stands for the "-# " that opens a caption line. Trailing spaces are the model's, if any.
const CAPTION_LINE = "⟦CAPTION_LINE⟧";
const CAPTION_LINE_REGEX = new RegExp(`${CAPTION_LINE}[ \\t]*`, "g");

export function markMarkupForTranslation(body: string): {
	marked: string;
	urls: string[];
} {
	const urls: string[] = [];
	const marked = body.replace(
		REVIEW_MARKUP_REGEX,
		(
			match,
			spoilerText,
			imageAlt,
			imageUrl,
			imageSize,
			imageCaption,
			linkText,
			linkUrl,
			spacer,
			_spacerHeight,
			captionMarker,
		) => {
			if (spoilerText !== undefined) {
				return `${SPOILER_OPEN}${spoilerText}${SPOILER_CLOSE}`;
			}
			if (imageUrl !== undefined) {
				// The size rides along with the URL, so it's restored untouched.
				const target = imageSize ? `${imageUrl} =${imageSize}` : imageUrl;
				const index = urls.push(target) - 1;
				const caption = imageCaption ? `${IMAGE_CAPTION}${imageCaption}` : "";
				return `${IMAGE_OPEN}${imageAlt}${caption}${IMAGE_CLOSE_PREFIX}${index}⟧`;
			}
			if (spacer !== undefined) {
				// Nothing to translate; an opaque token keeps "spacer" from becoming French.
				const index = urls.push(match) - 1;
				return `${KEEP_PREFIX}${index}⟧`;
			}
			if (captionMarker !== undefined) return CAPTION_LINE;
			const index = urls.push(linkUrl) - 1;
			return `${LINK_OPEN}${linkText}${LINK_CLOSE_PREFIX}${index}⟧`;
		},
	);
	return { marked, urls };
}

export function unmarkTranslatedMarkup(text: string, urls: string[]): string {
	const withSpoilers = text
		.replaceAll(SPOILER_OPEN, "||")
		.replaceAll(SPOILER_CLOSE, "||")
		.replace(CAPTION_LINE_REGEX, "-# ")
		.replace(
			KEEP_REGEX,
			(full, indexStr: string) => urls[Number(indexStr)] ?? full,
		);
	const withImages = withSpoilers.replace(
		IMAGE_CLOSE_REGEX,
		(full, inner: string, indexStr: string) => {
			const url = urls[Number(indexStr)];
			if (!url) return full;
			const [alt, caption] = inner.split(IMAGE_CAPTION);
			// A straight quote would end the caption early.
			return caption?.trim()
				? `![${alt}](${url} "${caption.trim().replaceAll('"', "”")}")`
				: `![${alt}](${url})`;
		},
	);
	return withImages.replace(
		LINK_CLOSE_REGEX,
		(full, linkText: string, indexStr: string) => {
			const url = urls[Number(indexStr)];
			return url ? `[${linkText}](${url})` : full;
		},
	);
}

// For prompts that rewrite marked text in English (translation words its own version).
export const REVIEW_MARKER_INSTRUCTIONS = `The text may contain marker tokens. ${SPOILER_OPEN}some phrase${SPOILER_CLOSE} hides a spoiler: whatever he wrote inside stays inside the pair, and nothing else goes in. ${LINK_OPEN}some phrase${LINK_CLOSE_PREFIX}0⟧ and ${IMAGE_OPEN}some phrase${IMAGE_CLOSE_PREFIX}1⟧ are a link and an image, and ${KEEP_PREFIX}2⟧ is a spacer: keep each one exactly as it is, with images and spacers as their own paragraph, near the point they go with. ${CAPTION_LINE} opens a small caption: keep it at the start of that caption's text, as its own paragraph. Never add markers that aren't in the notes.`;

export const REVIEW_TRANSLATION_SYSTEM = `You translate review text for a personal movie/TV/manga/game log from English to French. Keep the reviewer's opinions and tone — a natural translation that reads as if written in French, not a literal one.

${FRENCH_STYLE_RULES}

The text contains marker tokens in pairs, e.g. ${SPOILER_OPEN}some phrase${SPOILER_CLOSE} or ${LINK_OPEN}some phrase${LINK_CLOSE_PREFIX}0⟧ or ${IMAGE_OPEN}some phrase${IMAGE_CLOSE_PREFIX}1⟧ (the phrase may be empty; an image's phrase may also contain ${IMAGE_CAPTION} followed by its caption, keep that token between the two translated parts) — translate the phrase inside a pair normally, as part of the surrounding sentence, but leave the marker tokens themselves exactly as they are, immediately before/after the translated phrase: don't add, remove, rename, reorder, or explain them. Standalone tokens like ${KEEP_PREFIX}2⟧ stand for layout and must stay exactly where they are. ${CAPTION_LINE} opens a caption: leave it at the start of its line and translate the text after it. Reply with only the translated text: no preamble, no explanation, no surrounding quotes.`;
