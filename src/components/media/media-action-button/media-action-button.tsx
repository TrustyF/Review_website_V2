"use client";
import type { ReactNode } from "react";
import { Clickable } from "@/components/ui/clickable";
import styles from "./media-action-button.module.sass";

type Props = {
	icon: ReactNode;
	label: string;
	pressed: boolean;
	onClick: () => void;
	disabled?: boolean | undefined;
	className?: string | undefined;
};

// Round icon toggle beside a media title (watchlist, seen); pressed turns it --warning.
export function MediaActionButton({
	icon,
	label,
	pressed,
	onClick,
	disabled,
	className,
}: Props) {
	return (
		<Clickable
			className={className ? `${styles.trigger} ${className}` : styles.trigger}
			disabled={disabled}
			aria-pressed={pressed}
			title={label}
			aria-label={label}
			onClick={onClick}>
			{icon}
		</Clickable>
	);
}
