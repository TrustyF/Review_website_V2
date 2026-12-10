import { create } from "zustand";

// Open/close only, same as featured-manager-store.ts.
export const useHomeHighlightStore = create<{
	isOpen: boolean;
	open: () => void;
	close: () => void;
}>((set) => ({
	isOpen: false,
	open: () => set({ isOpen: true }),
	close: () => set({ isOpen: false }),
}));
