import { MediaType } from "@prisma/client";

const NAMED_ENTITIES: Record<string, string> = {
	amp: "&",
	quot: '"',
	apos: "'",
	lt: "<",
	gt: ">",
	nbsp: " ",
	hellip: "…",
	mdash: "—",
	ndash: "–",
	lsquo: "‘",
	rsquo: "’",
	ldquo: "“",
	rdquo: "”",
};

function fromCodePoint(code: number, fallback: string): string {
	return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : fallback;
}

export function decodeEntities(text: string): string {
	return text.replace(
		/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi,
		(match, hex, decimal, name) => {
			if (hex) return fromCodePoint(Number.parseInt(hex, 16), match);
			if (decimal) return fromCodePoint(Number(decimal), match);
			return NAMED_ENTITIES[name.toLowerCase()] ?? match;
		},
	);
}

function tidyWhitespace(text: string): string {
	return text
		.replace(/[^\S\n]+/g, " ")
		.replace(/ ?\n ?/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

// Google Books. Only real formatting tags go, so a bracketed name like "<Twilight>" survives.
export function cleanHtmlOverview(html: string): string | null {
	const text = html
		.replace(/\r\n?/g, "\n")
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<\/(?:p|div|li|ul|ol|h[1-6]|blockquote)>/gi, "\n\n")
		.replace(
			/<\/?(?:p|div|li|ul|ol|h[1-6]|blockquote|b|i|em|strong|u|a|span)(?:\s[^>]*)?>/gi,
			"",
		);
	return tidyWhitespace(decodeEntities(text)) || null;
}

const RULE =
	/^[^\S\n]*(?:(?:-[^\S\n]*){3,}|(?:_[^\S\n]*){3,}|(?:\*[^\S\n]*){3,})$/m;
const LINK = /\[([^\]]+)\]\(<?https?:[^)]*\)/g;
const EXTRAS_HEADING =
	/^[\s*_]*(?:notes?|awards?(?: won)?|links?|liens|additional links|official \w+)[\s*_]*:/i;
const ALL_BOLD = /^\*{2,3}[^*]+\*{2,3}$/;

function hasLink(text: string): boolean {
	return text.search(LINK) !== -1;
}

function isExtras(paragraph: string): boolean {
	return (
		hasLink(paragraph) ||
		EXTRAS_HEADING.test(paragraph) ||
		ALL_BOLD.test(paragraph.trim())
	);
}

// Nothing but links and punctuation, so there's no synopsis in it.
function isOnlyLinks(paragraph: string): boolean {
	return hasLink(paragraph) && !/\p{L}/u.test(paragraph.replace(LINK, ""));
}

// MangaDex appends links, awards and publisher notes after a rule or in trailing paragraphs.
function dropExtras(markdown: string): string {
	const synopsis =
		markdown.split(new RegExp(RULE, "gm")).find((part) => part.trim()) ?? "";
	const [first = "", ...rest] = synopsis.trim().split(/\n[^\S\n]*\n/);
	const lastProse = rest.findLastIndex((paragraph) => !isExtras(paragraph));
	const kept = rest.slice(0, lastProse + 1);
	if (kept.length === 0 && isOnlyLinks(first)) return "";
	return [first, ...kept].join("\n\n");
}

export function cleanMarkdownOverview(markdown: string): string | null {
	const text = dropExtras(markdown.replace(/\r\n?/g, "\n"))
		.replace(LINK, "$1")
		// "****" used as censorship isn't emphasis: the text must start right after the stars.
		.replace(/(\*{1,3})(?![\s*])([^*]+?)(?<!\s)\1/g, "$2")
		.replace(/(?<!\w)(_{1,3})(?![\s_])([^_]+?)(?<!\s)\1(?!\w)/g, "$2")
		.replace(/^#{1,6}\s+/gm, "")
		.replace(/\\([\\`*_{}[\]()#+\-.!>~])/g, "$1");
	return tidyWhitespace(decodeEntities(text)) || null;
}

// For text already saved. Comic tags were stripped on import, so only entities are left.
export function cleanSavedOverview(
	type: MediaType,
	overview: string,
): string | null {
	switch (type) {
		case MediaType.BOOK:
			return cleanHtmlOverview(overview);
		case MediaType.MANGA:
			return cleanMarkdownOverview(overview);
		case MediaType.COMIC:
			return decodeEntities(overview);
		default:
			return overview;
	}
}
