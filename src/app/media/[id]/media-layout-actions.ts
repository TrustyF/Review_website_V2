"use server";
import { cookies } from "next/headers";
import { MEDIA_LAYOUT_COOKIE } from "./media-layout";

// Setting a cookie re-renders the page by itself. No revalidatePath: anyone can call this,
// and it would drop the caches for every visitor.
export async function setNewMediaLayout(enabled: boolean): Promise<void> {
	(await cookies()).set(MEDIA_LAYOUT_COOKIE, enabled ? "new" : "classic", {
		path: "/",
		maxAge: 60 * 60 * 24 * 365,
		sameSite: "lax",
	});
}
