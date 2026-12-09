import { sendDueListAdditionEmails } from "@/server/email/send-list-addition-emails";

const TICK_MS = 60_000;

// On globalThis so a re-registered module (dev reloads) can't start a second timer.
const globalForScheduler = globalThis as typeof globalThis & {
	listAdditionEmailTimer?: NodeJS.Timeout;
};

// In-process timer: the app runs as a single long-lived container, and pending
// state lives in the DB (Notification.emailedAt), so a restart loses nothing.
export function startListAdditionEmailScheduler(): void {
	if (globalForScheduler.listAdditionEmailTimer) return;

	let running = false;
	async function tick() {
		// A slow batch (many SMTP sends) must not overlap the next tick and double-send.
		if (running) return;
		running = true;
		try {
			await sendDueListAdditionEmails();
		} catch (err) {
			console.error("List addition email tick failed", err);
		} finally {
			running = false;
		}
	}

	const timer = setInterval(() => void tick(), TICK_MS);
	timer.unref();
	globalForScheduler.listAdditionEmailTimer = timer;
}
