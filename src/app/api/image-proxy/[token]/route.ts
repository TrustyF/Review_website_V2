import { NextResponse } from "next/server";
import {
	assertAllowedImageUrl,
	resolveProxiedImageUrl,
} from "@/server/resolvers/image-proxy";
import { recordInvocation } from "@/server/dev/invocation-tracker";

const MAX_REDIRECTS = 3;

// Follows redirects by hand so every hop is re-checked against the host allowlist.
async function fetchAllowlisted(start: URL): Promise<Response> {
	// One shared timeout so a slow upstream can't hold the request open indefinitely.
	const signal = AbortSignal.timeout(10_000);
	let url = start;
	for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
		const res = await fetch(url, {
			headers: { Accept: "image/*" },
			redirect: "manual",
			signal,
		});
		const location = res.headers.get("location");
		if (res.status < 300 || res.status >= 400 || !location) return res;
		await res.body?.cancel();
		url = new URL(location, url);
		assertAllowedImageUrl(url);
	}
	throw new Error("Too many redirects");
}

export async function GET(
	_req: Request,
	{ params }: { params: Promise<{ token: string }> },
) {
	const { token } = await params;

	let url: URL;
	try {
		url = resolveProxiedImageUrl(token);
	} catch {
		return NextResponse.json({ error: "Invalid image token" }, { status: 400 });
	}

	// Split by upstream host too, so /dev/invocations shows which provider a spike came from.
	recordInvocation("GET /api/image-proxy");
	recordInvocation(`GET /api/image-proxy (${url.hostname})`);

	let upstream: Response;
	try {
		upstream = await fetchAllowlisted(url);
	} catch {
		return NextResponse.json(
			{ error: "Upstream image fetch failed" },
			{ status: 502 },
		);
	}
	if (!upstream.ok || !upstream.body) {
		return NextResponse.json(
			{ error: "Upstream image fetch failed" },
			{ status: 502 },
		);
	}
	// Never serve non-image upstream content (e.g. HTML) from our origin.
	const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
	if (!contentType.startsWith("image/")) {
		await upstream.body.cancel();
		return NextResponse.json(
			{ error: "Upstream returned a non-image" },
			{ status: 502 },
		);
	}

	return new NextResponse(upstream.body, {
		headers: {
			"Content-Type": contentType,
			"X-Content-Type-Options": "nosniff",
			// s-maxage lets the edge CDN serve repeat requests without re-invoking this function; safe since tokens are content-addressed.
			"Cache-Control":
				"public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400",
		},
	});
}
