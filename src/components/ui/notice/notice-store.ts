import { create } from "zustand";

export type NoticeAction = { label: string; onClick: () => void };

type Notice = {
	id: number;
	message: string;
	// "info" carries an optional one-click action (e.g. a suggestion after saving).
	kind: "error" | "info";
	action?: NoticeAction | undefined;
};

const AUTO_DISMISS_MS = 6000;
// Longer, so there's time to read the suggestion and reach the button.
const SUGGESTION_DISMISS_MS = 10000;
const MAX_VISIBLE = 3;

const timers = new Map<number, ReturnType<typeof setTimeout>>();
let nextId = 1;

export const useNoticeStore = create<{
	notices: Notice[];
	dismiss: (id: number) => void;
}>((set) => ({
	notices: [],
	dismiss: (id) => {
		clearTimeout(timers.get(id));
		timers.delete(id);
		set((s) => ({ notices: s.notices.filter((n) => n.id !== id) }));
	},
}));

function scheduleDismiss(id: number, ms: number) {
	clearTimeout(timers.get(id));
	timers.set(
		id,
		setTimeout(() => useNoticeStore.getState().dismiss(id), ms),
	);
}

function show(notice: Omit<Notice, "id">, ms: number): void {
	const { notices } = useNoticeStore.getState();
	// Same message again (e.g. a retried click) restarts its timer instead of stacking.
	const existing = notices.find((n) => n.message === notice.message);
	if (existing) {
		scheduleDismiss(existing.id, ms);
		return;
	}
	const id = nextId++;
	const kept = notices.slice(-(MAX_VISIBLE - 1));
	for (const dropped of notices.slice(0, notices.length - kept.length)) {
		clearTimeout(timers.get(dropped.id));
		timers.delete(dropped.id);
	}
	useNoticeStore.setState({ notices: [...kept, { id, ...notice }] });
	scheduleDismiss(id, ms);
}

// Callable from anywhere (components, contexts, plain async code). Shown by NoticeViewport.
export function showError(message: string): void {
	show({ message, kind: "error" }, AUTO_DISMISS_MS);
}

// Non-error prompt with one action; clicking it runs the action and closes the notice.
export function showSuggestion(message: string, action: NoticeAction): void {
	show({ message, kind: "info", action }, SUGGESTION_DISMISS_MS);
}
