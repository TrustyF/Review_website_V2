const VIDEO_ID = /^[\w-]{11}$/;
const YOUTUBE_HOST = /^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/;

// Accepts any usual YouTube link shape, or a bare video id. Null when it's neither.
export function parseYoutubeId(input: string): string | null {
	const text = input.trim();
	if (VIDEO_ID.test(text)) return text;

	let url: URL;
	try {
		url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
	} catch {
		return null;
	}

	const [first, second] = url.pathname.split("/").filter(Boolean);
	let id: string | null | undefined = null;
	if (/^(?:www\.)?youtu\.be$/.test(url.hostname)) {
		id = first;
	} else if (YOUTUBE_HOST.test(url.hostname)) {
		id = ["embed", "shorts", "live", "v"].includes(first ?? "")
			? second
			: url.searchParams.get("v");
	}
	return id && VIDEO_ID.test(id) ? id : null;
}
