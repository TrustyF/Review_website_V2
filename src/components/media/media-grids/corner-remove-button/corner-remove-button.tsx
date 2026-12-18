"use client";
import { Clickable } from "@/components/ui/clickable";
import styles from "./corner-remove-button.module.sass";

type Props = {
	"aria-label": string;
	onClick: () => void;
	disabled?: boolean | undefined;
};

// × badge in a grid item's top-right corner, shown on hover by LazyMediaGrid's [data-reveal-on-hover] rule.
export function CornerRemoveButton({
	"aria-label": ariaLabel,
	onClick,
	disabled,
}: Props) {
	return (
		<Clickable
			className={styles.button}
			data-reveal-on-hover
			aria-label={ariaLabel}
			disabled={disabled}
			onClick={onClick}>
			×
		</Clickable>
	);
}
