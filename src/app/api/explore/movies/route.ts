import { NextResponse } from "next/server";
import { searchMovieSuggestions } from "@/components/explore/explore-like-query";
import { getLocale } from "@/lib/i18n/get-locale";
import { allowVisitorRequest } from "@/server/lib/visitor-rate-limit";

// GET for the same reason as /api/search: typing-ahead requests can run in parallel and be aborted.
export async function GET(req: Request) {
	if (!allowVisitorRequest(req.headers))
		return NextResponse.json({ error: "Too many requests" }, { status: 429 });
	const query = new URL(req.url).searchParams.get("q") ?? "";
	try {
		const results = await searchMovieSuggestions(query, await getLocale());
		return NextResponse.json(results, {
			// private: titles depend on the locale cookie.
			headers: { "Cache-Control": "private, max-age=60" },
		});
	} catch (err) {
		console.error("Explore movie search failed", err);
		return NextResponse.json({ error: "Search failed" }, { status: 502 });
	}
}
