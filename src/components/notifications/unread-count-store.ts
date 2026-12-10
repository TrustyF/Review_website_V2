import { create } from "zustand";
import { getUnreadNotificationCount } from "@/components/notifications/notification-actions";

// Shared by NotificationBell (reads) and NotificationFeed (marks read), so the
// badge updates as soon as notifications are read instead of on the next page change.
export const useUnreadCountStore = create<{
	count: number;
	setCount: (count: number) => void;
}>((set) => ({
	count: 0,
	setCount: (count) => set({ count }),
}));

// Requests can overlap (route change + mark-read); only the newest one wins.
let latestRequest = 0;

export async function refreshUnreadCount(): Promise<void> {
	const request = ++latestRequest;
	const count = await getUnreadNotificationCount();
	if (request === latestRequest) useUnreadCountStore.getState().setCount(count);
}
