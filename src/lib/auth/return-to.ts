// Same-origin paths only: blocks open redirects and javascript: URLs.
export function safeReturnPath(raw: string | null | undefined): string | null {
	if (
		!raw ||
		!raw.startsWith("/") ||
		raw.startsWith("//") ||
		raw.startsWith("/\\")
	)
		return null;
	return raw;
}

// Pages that make no sense to come back to after signing in.
const NO_RETURN = [
	"/login",
	"/signup",
	"/onboarding",
	"/forgot-password",
	"/reset-password",
];

// Sign-in link that brings the visitor back to `returnTo` afterwards.
export function loginHref(returnTo?: string | null): string {
	const path = safeReturnPath(returnTo);
	if (!path || path === "/" || NO_RETURN.some((p) => path.startsWith(p)))
		return "/login";
	return `/login?callbackUrl=${encodeURIComponent(path)}`;
}

// Same, for the sign-up page (it reads the same callbackUrl param).
export function signupHref(returnTo?: string | null): string {
	return loginHref(returnTo).replace(/^\/login/, "/signup");
}
