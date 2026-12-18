"use client";
import { CSSProperties, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ImageIcon } from "lucide-react";
import { MediaCardRecord } from "@/components/media/types";
import { Hitbox } from "@/components/ui/hitbox";
import { useIsAdmin } from "@/lib/use-is-admin";
import { useIsMobileViewport } from "@/lib/use-is-mobile-viewport";
import { useImageEditPopover } from "@/components/media/media-management/media-detail-inline-editor/use-image-edit-popover";
import { EditImagePopover } from "@/components/media/media-management/media-detail-inline-editor/edit-image-popover";
import {
	getAlternativePosters,
	updateMediaPoster,
} from "@/components/media/media-management/media-editor/media-image-actions";

const POPOVER_WIDTH = 400;
// Headroom to prevent overflow when opening near bottom.
const POPOVER_HEIGHT_BUDGET = 480;
const GAP = 8;

type Props = {
	media: MediaCardRecord;
	className?: string | undefined;
	// Lets the card show the pick immediately (see media-mini-card-shell.tsx's own comment) —
	// null reverts to media.posterSrc, e.g. after a failed save.
	onPosterChange: (previewSrc: string | null) => void;
	// Smaller than default 15 when stacked to avoid overlapping neighboring button.
	hitboxPadding?: number;
};

// Uses position:fixed next to clicked card; saves immediately (no publish flow)
export function PosterQuickEditButton({
	media,
	className,
	onPosterChange,
	hitboxPadding = 15,
}: Props) {
	const sessionIsAdmin = useIsAdmin();
	const isMobileViewport = useIsMobileViewport();
	// Mobile admin edits are intentionally unsupported (same rule as MediaEditButton).
	const isAdmin = sessionIsAdmin && !isMobileViewport;

	const [popoverStyle, setPopoverStyle] = useState<CSSProperties | null>(null);
	// The portaled popover's own root — see the outside-click comment below.
	const popoverRef = useRef<HTMLDivElement>(null);

	const {
		containerRef,
		isOpen,
		setIsOpen,
		urlInput,
		setUrlInput,
		pick,
		submitUrl,
		close,
	} = useImageEditPopover({
		initialSrc: media.posterSrc,
		stagedSrc: null,
		onStage: (path, previewSrc) => {
			// Optimistic — see media-mini-card-shell.tsx's comment on why this can't wait for the
			// server round-trip.
			onPosterChange(previewSrc);
			updateMediaPoster(media.id, path).catch(() => onPosterChange(null));
		},
		// Popover portaled to <body>, so without this extraContainerRef, outside-click check treats popover clicks as "outside" and closes it immediately.
		extraContainerRef: popoverRef,
	});

	if (!media.id) return null;
	if (!isAdmin) return null;

	function open() {
		const rect = containerRef.current?.getBoundingClientRect();
		if (rect) {
			const left = Math.min(
				rect.right + GAP,
				window.innerWidth - POPOVER_WIDTH - GAP,
			);
			const top = Math.min(
				rect.top,
				window.innerHeight - POPOVER_HEIGHT_BUDGET,
			);
			setPopoverStyle({
				position: "fixed",
				top: Math.max(GAP, top),
				left: Math.max(GAP, left),
			});
		}
		setIsOpen(true);
	}

	return (
		<div className={className} ref={containerRef}>
			<Hitbox onClick={open} padding={hitboxPadding} aria-label="Edit poster">
				<ImageIcon size={16} aria-hidden />
			</Hitbox>

			{isOpen &&
				popoverStyle &&
				// Portaled to <body>; card's contain: paint clips fixed descendants,
				// so portal sidesteps containment.
				createPortal(
					<div ref={popoverRef}>
						<EditImagePopover
							title="Change poster"
							draft={media}
							fetchOptions={getAlternativePosters}
							onPick={pick}
							altText="Alternative poster option"
							errorText="Couldn't load alternative posters. Try again later."
							optionAspectRatio={undefined}
							urlInput={urlInput}
							onUrlInputChange={setUrlInput}
							onSubmitUrl={submitUrl}
							onClose={close}
							style={popoverStyle}
						/>
					</div>,
					document.body,
				)}
		</div>
	);
}
