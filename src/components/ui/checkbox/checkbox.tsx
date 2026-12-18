"use client";
import { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { Check } from "lucide-react";
import styles from "./checkbox.module.sass";

type Props = {
	checked: boolean;
	onChange: (next: boolean) => void;
	// Label content; the whole row toggles, like a native <label>.
	children?: ReactNode;
	disabled?: boolean | undefined;
	// The caller's row layout.
	className?: string | undefined;
	// "radio" draws a dot, for one-of-several choices.
	variant?: "box" | "radio";
};

// Native checkbox/radio replacement, so no browser chrome shows; Space/Enter toggle from the keyboard.
export function Checkbox({
	checked,
	onChange,
	children,
	disabled,
	className,
	variant = "box",
}: Props) {
	function toggle() {
		if (!disabled) onChange(!checked);
	}

	function handleClick(e: MouseEvent<HTMLDivElement>) {
		// Links inside the label still navigate without toggling.
		if ((e.target as HTMLElement).closest("a")) return;
		toggle();
	}

	function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
		if (e.key !== " " && e.key !== "Enter") return;
		e.preventDefault();
		toggle();
	}

	return (
		<div
			role={variant === "radio" ? "radio" : "checkbox"}
			aria-checked={checked}
			aria-disabled={disabled || undefined}
			tabIndex={disabled ? -1 : 0}
			className={[styles.row, className].filter(Boolean).join(" ")}
			onClick={handleClick}
			onKeyDown={handleKeyDown}>
			<span
				className={variant === "radio" ? styles.radio : styles.box}
				data-checked={checked}>
				{checked && variant === "box" && <Check size={12} strokeWidth={3} />}
			</span>
			{children}
		</div>
	);
}
