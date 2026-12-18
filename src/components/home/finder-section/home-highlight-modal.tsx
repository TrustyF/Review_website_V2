"use client";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import {
	AdminPickerList,
	AdminPickerRow,
	AdminPickerStatus,
} from "@/components/admin/admin-picker/admin-picker";
import {
	AdminSheet,
	AdminSheetDivider,
	AdminSheetSection,
} from "@/components/admin/admin-sheet/admin-sheet";
import { Spinner } from "@/components/ui/spinner/spinner";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { useHomeHighlightStore } from "./home-highlight-store";
import {
	getHomeHighlightOptions,
	type HomeHighlightOption,
	setHomeHighlightList,
} from "./home-highlight-actions";

// Admin tool for what fills the home page's "Start here" slot. Mounted once in layout.tsx, like FeaturedManagerModal.
export function HomeHighlightModal() {
	const isOpen = useHomeHighlightStore((s) => s.isOpen);
	const close = useHomeHighlightStore((s) => s.close);

	const [lists, setLists] = useState<HomeHighlightOption[]>([]);
	const [current, setCurrent] = useState<number | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [pending, setPending] = useState(false);

	function refetch() {
		setIsLoading(true);
		getHomeHighlightOptions()
			.then((options) => {
				setLists(options.lists);
				setCurrent(options.current);
			})
			.finally(() => setIsLoading(false));
	}

	// Fresh on every open; setState deferred out of the effect body, same as FeaturedManagerModal.
	useEffect(() => {
		if (!isOpen) return;
		const timeout = setTimeout(refetch, 0);
		return () => clearTimeout(timeout);
	}, [isOpen]);

	useScrollLock(isOpen);

	if (!isOpen) return null;

	// Optimistic; re-syncs from the server once the call settles.
	function use(listId: number | null) {
		setPending(true);
		setCurrent(listId);
		setHomeHighlightList(listId)
			.catch(() => {})
			.finally(() => {
				setPending(false);
				refetch();
			});
	}

	return (
		<AdminSheet
			title="Home highlight"
			intro="Fills the “Let's get you started” slot on the home page."
			onClose={close}>
			<AdminPickerList>
				<AdminPickerRow
					icon={<Heart size={18} />}
					title="Start here"
					detail="Default"
					actionLabel={current === null ? "Current" : "Use"}
					disabled={current === null || pending}
					onAction={() => use(null)}
				/>
			</AdminPickerList>

			<AdminSheetDivider />

			<AdminSheetSection title="Highlight a list">
				{isLoading && lists.length === 0 ? (
					<Spinner inline />
				) : lists.length === 0 ? (
					<AdminPickerStatus>No public lists yet.</AdminPickerStatus>
				) : (
					<AdminPickerList tall>
						{lists.map((list) => (
							<AdminPickerRow
								key={list.id}
								posterSrc={list.posterSrc}
								title={list.title}
								detail={`${list.itemCount} ${list.itemCount === 1 ? "title" : "titles"}`}
								actionLabel={current === list.id ? "Current" : "Use"}
								disabled={current === list.id || pending}
								onAction={() => use(list.id)}
							/>
						))}
					</AdminPickerList>
				)}
			</AdminSheetSection>
		</AdminSheet>
	);
}
