import { NextResponse } from "next/server";
import { parseLikedId } from "@/components/explore/explore-like";
import { loadLikedMovie } from "@/components/explore/explore-like-query";
import { getLocale } from "@/lib/i18n/get-locale";
import { allowVisitorRequest } from "@/server/lib/visitor-rate-limit";

// The catalog movies closest to a TMDB one.
export async function GET(
	req: Request,
	{ params }: { params: Promise<{ tmdbId: string }> },
) {
	const id = parseLikedId((await params).tmdbId);
	if (id === null)
		return NextResponse.json({ error: "Invalid movie id" }, { status: 400 });
	if (!allowVisitorRequest(req.headers))
		return NextResponse.json({ error: "Too many requests" }, { status: 429 });
	try {
		const liked = await loadLikedMovie(id, await getLocale());
		if (!liked)
			return NextResponse.json({ error: "Movie not found" }, { status: 404 });
		return NextResponse.json(liked);
	} catch (err) {
		console.error(`Explore suggestions failed for TMDB movie ${id}`, err);
		return NextResponse.json({ error: "Lookup failed" }, { status: 502 });
	}
}
