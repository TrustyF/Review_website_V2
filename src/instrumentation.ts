// Patches global fetch with hard ceiling; steps aside if caller
// supplied signal (no racing/clamping).
const DEFAULT_FETCH_TIMEOUT_MS = 10_000;

export async function register() {
	if (process.env.NEXT_RUNTIME !== "nodejs") return;

	const originalFetch = globalThis.fetch;

	globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
		if (init?.signal) return originalFetch(input, init);
		return originalFetch(input, {
			...init,
			signal: AbortSignal.timeout(DEFAULT_FETCH_TIMEOUT_MS),
		});
	}) as typeof fetch;

	// Production server only: never during `next build`, and never from `next dev`
	// (a local DB restored from a backup still holds real users' emails).
	if (
		process.env.NODE_ENV === "production" &&
		process.env.NEXT_PHASE !== "phase-production-build" &&
		process.env.SMTP_HOST
	) {
		const { startListAdditionEmailScheduler } = await import(
			"@/server/email/list-addition-email-scheduler"
		);
		startListAdditionEmailScheduler();
	}
}
