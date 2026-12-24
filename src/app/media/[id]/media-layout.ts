import { cookies } from "next/headers";

export const MEDIA_LAYOUT_COOKIE = "mediaLayout";

// Trial of the facts-under-poster layout; visitors opt in with LayoutToggle.
export async function isNewMediaLayout(): Promise<boolean> {
	return (await cookies()).get(MEDIA_LAYOUT_COOKIE)?.value === "new";
}
