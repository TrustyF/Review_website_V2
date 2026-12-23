import {
	GoogleBooksSearchResponseSchema,
	GoogleBooksVolume,
	GoogleBooksVolumeSchema,
} from "./schema";
import { parseOrThrow } from "@/lib/arktype/parse-or-throw";
import { createRateLimiter } from "@/server/lib/rate-limited-fetch";
import { cachedJson } from "@/server/lib/response-cache";
import { SEARCH_PAGE_SIZE } from "@/server/lib/search-page-size";

const GOOGLE_BOOKS_BASE = "https://www.googleapis.com/books/v1";

// No documented per-second limit (quota is daily); light defensive spacing for consistency with other sources.
const limiter = createRateLimiter({ minIntervalMs: 100 });

function apiKey(): string {
	const key = process.env.GOOGLE_BOOKS_API_KEY;
	if (!key) throw new Error("Missing GOOGLE_BOOKS_API_KEY env var");
	return key;
}

async function googleBooksFetch(
	url: URL,
	signal?: AbortSignal,
): Promise<unknown> {
	const res = await limiter.fetch(url, signal ? { signal } : {});
	if (!res.ok) {
		throw new Error(`Google Books request failed (${res.status}): ${url}`);
	}
	return res.json();
}

// A wrong/missing GOOGLE_BOOKS_API_KEY gets a 400 here, so this covers both "down" and "bad key".
export async function isGoogleBooksReachable(): Promise<boolean> {
	try {
		const url = new URL(`${GOOGLE_BOOKS_BASE}/volumes`);
		url.searchParams.set("key", apiKey());
		url.searchParams.set("q", "a");
		url.searchParams.set("maxResults", "1");

		await googleBooksFetch(url, AbortSignal.timeout(5000));
		return true;
	} catch {
		return false;
	}
}

export async function fetchGoogleBooksById(
	id: string,
): Promise<GoogleBooksVolume> {
	const url = new URL(`${GOOGLE_BOOKS_BASE}/volumes/${id}`);
	url.searchParams.set("key", apiKey());

	const json = await cachedJson("google-books", `volume-${id}`, () =>
		googleBooksFetch(url),
	);
	return parseOrThrow(GoogleBooksVolumeSchema, json);
}

export async function searchGoogleBooks(
	query: string,
	page: number,
): Promise<GoogleBooksVolume[]> {
	const url = new URL(`${GOOGLE_BOOKS_BASE}/volumes`);
	url.searchParams.set("key", apiKey());
	url.searchParams.set("q", query);
	url.searchParams.set("maxResults", String(SEARCH_PAGE_SIZE));
	url.searchParams.set("startIndex", String((page - 1) * SEARCH_PAGE_SIZE));

	const json = await googleBooksFetch(url);
	const parsed = parseOrThrow(GoogleBooksSearchResponseSchema, json);
	return parsed.items ?? [];
}
