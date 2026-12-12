export function countWords(text: string | null | undefined): number {
	return text?.trim().split(/\s+/).filter(Boolean).length ?? 0;
}

// "1 word", "342 words"
export function wordsLabel(count: number): string {
	return `${count} ${count === 1 ? "word" : "words"}`;
}
