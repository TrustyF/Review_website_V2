import { create } from "zustand";

type Notice = { id: number; message: string };

const AUTO_DISMISS_MS = 6000;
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

function scheduleDismiss(id: number) {
	clearTimeout(timers.get(id));
	timers.set(
		id,
		setTimeout(() => useNoticeStore.getState().dismiss(id), AUTO_DISMISS_MS),
	);
}

// Callable from anywhere (components, contexts, plain async code). Shown by NoticeViewport.
export function showError(message: string): void {
	const { notices } = useNoticeStore.getState();
	// Same message again (e.g. a retried click) restarts its timer instead of stacking.
	const existing = notices.find((n) => n.message === message);
	if (existing) {
		scheduleDismiss(existing.id);
		return;
	}
	const id = nextId++;
	const kept = notices.slice(-(MAX_VISIBLE - 1));
	for (const dropped of notices.slice(0, notices.length - kept.length)) {
		clearTimeout(timers.get(dropped.id));
		timers.delete(dropped.id);
	}
	useNoticeStore.setState({ notices: [...kept, { id, message }] });
	scheduleDismiss(id);
}
