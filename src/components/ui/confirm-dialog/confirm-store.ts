import { create } from "zustand";

type ConfirmRequest = {
	message: string;
	confirmLabel: string;
	danger: boolean;
	resolve: (confirmed: boolean) => void;
};

export const useConfirmStore = create<{ request: ConfirmRequest | null }>(
	() => ({ request: null }),
);

type Options = {
	confirmLabel?: string;
	// Red confirm button, for deletes.
	danger?: boolean;
};

// Promise-based window.confirm stand-in, rendered by <ConfirmDialog /> in the root layout.
export function confirmDialog(
	message: string,
	{ confirmLabel = "OK", danger = false }: Options = {},
) {
	return new Promise<boolean>((resolve) => {
		// A newer request cancels one still open.
		useConfirmStore.getState().request?.resolve(false);
		useConfirmStore.setState({
			request: { message, confirmLabel, danger, resolve },
		});
	});
}

export function settleConfirm(confirmed: boolean) {
	const { request } = useConfirmStore.getState();
	if (!request) return;
	useConfirmStore.setState({ request: null });
	request.resolve(confirmed);
}
