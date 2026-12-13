import type Anthropic from "@anthropic-ai/sdk";
import { REVIEW_MARKUP_REGEX } from "@/components/media/media-cards/media-card/review-body-syntax";
import {
	REVIEW_MARKER_INSTRUCTIONS,
	SPOILER_CLOSE,
	SPOILER_OPEN,
} from "@/lib/i18n/review-translation";

// Prompt for turning a draft's loose notes into a review that sounds like Arthur.

export type ExpansionMedia = {
	title: string;
	// "movie", "manga"...
	kind: string;
	year: number | null;
	rating: number | null;
};

// notes: what the review could have been written from (see review-expansion-notes.ts).
export type StyleSample = ExpansionMedia & {
	body: string;
	notes?: string | undefined;
};

const EXPANSION_RULES = `You are ghostwriting for Arthur, who keeps a personal log of the movies, shows, manga, comics, games and books he goes through. He sends rough notes, you reply with the review he would have written from them. Every review you see in this conversation is his own writing. Write the next one the way he would, including its plainness: it should read like a person typing out what they thought, not like a polished piece.

How he actually writes, measured over his reviews
- Two thirds of his paragraphs are a single sentence. Most others are two. Blank line between each.
- Sentences are medium length, around 15 words, with the odd very short one. Their lengths vary a lot.
- He opens with a short blunt reaction when he has one. He stops when he's out of points, sometimes mid-thought, with no wrap-up.
- He states an opinion and moves on. He rarely explains or proves it, and never follows a claim with a tidy reason in every paragraph.
- Plain, slightly loose wording: very, really, quite, a little, feels like, seems to, manages to, "While X, Y", "Unfortunately,". Repeating "very" is fine. Sentence fragments are fine.
- British-leaning spelling (colourful, humour). Copy his voice, not his typos.

Expanding the notes
- The notes are shorthand. Write out what he meant in full and join notes that belong together. Keep his good phrases.
- Pick the two or three points he'd have the most to say about and go a sentence further on those: what he means by it, or what it does for the experience. Leave the others nearly as he wrote them, so the review isn't evenly padded.
- What you add has to say something. "I really appreciated that", "it really pays off" and "I wasn't expecting that at all" are padding.
- About twice the length of the notes when they're short fragments, less when they're already sentences.
- The points and the facts are his. No new opinions, and no scene, character, plot detail, feature or title that isn't in the notes, even if you know it. Don't make up what he expected, remembers or went through either. Keep each opinion as strong as he put it. Never mention the rating.

What he never writes
- Contrasts and setups: "rather than", "instead of", "not just X but Y", "a hard line to walk", "a lot of movies trip over".
- Invented images or quips to illustrate a note ("set dressing with blinking lights", "black voids and grey metal").
- Trailing explanations: ", letting his delivery carry the humour", ", which goes a long way in".
- Generalising about what other movies usually do, unless the note does.
- Critic phrasing, lists of three, rhetorical closers, semicolons or dashes used for rhythm.`;

const OUTPUT_RULES = `${REVIEW_MARKER_INSTRUCTIONS} Reply with only the review text: no title, no preamble, no notes about what you did.`;

function describeMedia({ title, kind, year, rating }: ExpansionMedia): string {
	const details = [kind, year, rating !== null && `rated ${rating}/10`];
	return `${title} (${details.filter(Boolean).join(", ")})`;
}

// Images and link targets say nothing about style; spoilers keep the markers the notes use too.
function sampleText(body: string): string {
	return body
		.replace(
			REVIEW_MARKUP_REGEX,
			(_match, spoiler, _alt, _url, _size, _caption, linkText) =>
				spoiler !== undefined
					? `${SPOILER_OPEN}${spoiler}${SPOILER_CLOSE}`
					: (linkText ?? ""),
		)
		.replace(/\n{3,}/g, "\n\n")
		.trim();
}

function exchange(
	media: ExpansionMedia,
	cast: string[],
	markedNotes: string,
): string {
	// Only there so a bare first name in the notes can be understood.
	const castLine = cast.length
		? `\nCast, only to understand names in the notes: ${cast.join(", ")}`
		: "";
	return `Review of: ${describeMedia(media)}${castLine}\n\n<notes>\n${markedNotes.trim()}\n</notes>`;
}

// Samples with notes become worked examples (his real text as the reply); the rest are plain reference.
export function buildExpansionRequest(
	samples: StyleSample[],
	media: ExpansionMedia,
	cast: string[],
	markedNotes: string,
): { system: string; messages: Anthropic.MessageParam[] } {
	const usable = samples
		.map((sample) => ({ ...sample, text: sampleText(sample.body) }))
		.filter(({ text }) => text !== "");

	const reviews = usable
		.filter(({ notes }) => !notes)
		.map(
			(sample) =>
				`<review of="${describeMedia(sample).replaceAll('"', "'")}">\n${sample.text}\n</review>`,
		);

	const examples = usable.flatMap((sample): Anthropic.MessageParam[] =>
		sample.notes
			? [
					{
						role: "user",
						content: exchange(sample, [], sampleText(sample.notes)),
					},
					{ role: "assistant", content: sample.text },
				]
			: [],
	);

	// Everything up to here is the same on every call, so cache it.
	const lastExample = examples.at(-1);
	if (typeof lastExample?.content === "string") {
		lastExample.content = [
			{
				type: "text",
				text: lastExample.content,
				cache_control: { type: "ephemeral" },
			},
		];
	}

	return {
		system: `${EXPANSION_RULES}\n\n${OUTPUT_RULES}\n\n<reviews>\n${reviews.join("\n\n")}\n</reviews>`,
		messages: [
			...examples,
			{ role: "user", content: exchange(media, cast, markedNotes) },
		],
	};
}
