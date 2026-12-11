"use client";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play } from "lucide-react";
import { ExplorePill } from "@/components/explore/explore-pill";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { TrailerModal } from "./trailer-modal";

type Props = {
	trailerKey: string;
	title: string;
};

// Nothing is requested from YouTube until the modal mounts on click.
export function TrailerButton({ trailerKey, title }: Props) {
	const dict = useDictionary();
	const [isOpen, setIsOpen] = useState(false);
	const triggerRef = useRef<HTMLDivElement>(null);

	const close = useCallback(() => {
		setIsOpen(false);
		triggerRef.current
			?.querySelector<HTMLElement>("[role=button]")
			?.focus({ preventScroll: true });
	}, []);

	return (
		<div ref={triggerRef}>
			<ExplorePill
				icon={Play}
				label={dict.mediaDetail.trailer}
				onClick={() => setIsOpen(true)}
			/>
			{isOpen &&
				createPortal(
					<TrailerModal
						trailerKey={trailerKey}
						title={title}
						onClose={close}
					/>,
					document.body,
				)}
		</div>
	);
}
