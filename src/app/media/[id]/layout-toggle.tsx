"use client";
import { useTransition } from "react";
import { PanelLeft, PanelRight } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { setNewMediaLayout } from "./media-layout-actions";
import styles from "./media-detail.module.sass";

export function LayoutToggle({ isNew }: { isNew: boolean }) {
	const dict = useDictionary();
	// Shows which side the facts move to.
	const Icon = isNew ? PanelRight : PanelLeft;
	const [isPending, startTransition] = useTransition();

	return (
		<Clickable
			className={styles.layout_toggle}
			disabled={isPending}
			onClick={() => startTransition(() => setNewMediaLayout(!isNew))}>
			<Icon size={14} aria-hidden />
			{isNew ? dict.mediaDetail.backToOldLayout : dict.mediaDetail.tryNewLayout}
		</Clickable>
	);
}
