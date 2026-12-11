const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;

// In-memory fixed window: the site runs as one long-lived container.
let windowStart = 0;
const counts = new Map<string, number>();

// Guards public routes that call TMDB, whose request queue is shared with the rest of the site.
export function allowVisitorRequest(headers: Headers): boolean {
	const now = Date.now();
	if (now - windowStart >= WINDOW_MS) {
		windowStart = now;
		counts.clear();
	}
	// Set by Cloudflare, the only way in from outside; everyone else shares one bucket.
	const visitor = headers.get("cf-connecting-ip") ?? "direct";
	const count = (counts.get(visitor) ?? 0) + 1;
	counts.set(visitor, count);
	return count <= MAX_PER_WINDOW;
}
