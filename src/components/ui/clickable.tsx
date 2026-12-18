import { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";

type Props = {
	onClick?: () => void;
	children?: ReactNode;
	className?: string | undefined;
	style?: CSSProperties | undefined;
	title?: string | undefined;
	disabled?: boolean | undefined;
	ref?: Ref<HTMLDivElement>;
	"aria-label"?: string | undefined;
	"aria-pressed"?: boolean | undefined;
	"aria-current"?: boolean | "true" | "false" | undefined;
	"aria-expanded"?: boolean | undefined;
	// Styling hooks such as data-active, as the toggle-pill mixin reads.
	[data: `data-${string}`]: string | boolean | undefined;
	// Hidden until the parent grid item is hovered (see lazy-media-grid.module.sass).
	"data-reveal-on-hover"?: boolean;
};

// Avoids button's browser defaults; role=button + Enter/Space keeps it keyboard-operable
export function Clickable({
	onClick,
	children,
	className,
	style,
	title,
	disabled,
	ref,
	...aria
}: Props) {
	function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
		if (disabled) return;
		if (e.key !== "Enter" && e.key !== " ") return;
		e.preventDefault();
		onClick?.();
	}

	return (
		<div
			ref={ref}
			role="button"
			tabIndex={disabled ? -1 : 0}
			aria-disabled={disabled || undefined}
			className={className}
			style={style}
			title={title}
			onClick={disabled ? undefined : onClick}
			onKeyDown={handleKeyDown}
			{...aria}>
			{children}
		</div>
	);
}
