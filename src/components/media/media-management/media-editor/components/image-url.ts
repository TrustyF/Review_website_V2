// Pasted poster/banner source: a web link, or a site path such as a fresh /cropped/ image.
export function isImageUrl(input: string): boolean {
	return /^(https?:\/\/|\/)\S+$/.test(input.trim());
}
