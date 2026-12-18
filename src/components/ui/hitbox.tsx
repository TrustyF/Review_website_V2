import { CSSProperties, KeyboardEvent, ReactNode } from "react";
import styles from "./hitbox.module.sass";

type Props = {
	onClick?: () => void;
	onMouseEnter?: () => void;
	onMouseLeave?: () => void;
	onMouseMove?: () => void;
	children: ReactNode;
	/** Extra hit margin around the child, in px. */
	padding?: number;
	className?: string | undefined;
	style?: CSSProperties | undefined;
	// The hit area is empty, so it needs its own accessible name.
	"aria-label"?: string | undefined;
	"aria-expanded"?: boolean | undefined;
};

// Sized box with an invisible hit area inset by padding for easier click/hover; keyboard-operable when onClick is set.
export function Hitbox({
	onClick,
	onMouseEnter,
	onMouseLeave,
	onMouseMove,
	children,
	padding = 0,
	className,
	style,
	"aria-label": ariaLabel,
	"aria-expanded": ariaExpanded,
}: Props) {
	function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
		if (e.key !== "Enter" && e.key !== " ") return;
		e.preventDefault();
		onClick?.();
	}

	return (
		<div className={[className].filter(Boolean).join(" ")} style={style}>
			{children}
			{onClick ? (
				<div
					role="button"
					tabIndex={0}
					className={styles.hit_area}
					style={{ inset: -padding }}
					aria-label={ariaLabel}
					aria-expanded={ariaExpanded}
					onClick={onClick}
					onKeyDown={handleKeyDown}
					onMouseEnter={onMouseEnter}
					onMouseLeave={onMouseLeave}
					onMouseMove={onMouseMove}
				/>
			) : (
				<div
					className={styles.hit_area}
					style={{ inset: -padding }}
					onMouseEnter={onMouseEnter}
					onMouseLeave={onMouseLeave}
					onMouseMove={onMouseMove}
				/>
			)}
		</div>
	);
}
