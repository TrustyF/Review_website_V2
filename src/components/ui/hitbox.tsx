import { CSSProperties, MouseEvent, ReactNode } from "react";
import styles from "./hitbox.module.sass";

type Props = {
	onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
	onMouseEnter?: () => void;
	onMouseLeave?: () => void;
	onMouseMove?: () => void;
	children: ReactNode;
	/** Extra hit margin around the child, in px. */
	padding?: number;
	className?: string | undefined;
	style?: CSSProperties | undefined;
	// The hit area is an empty button, so it needs its own accessible name.
	"aria-label"?: string | undefined;
	"aria-expanded"?: boolean | undefined;
};

// Sized box with invisible hit area inset by padding for easier click/hover. Renders <button> only when onClick; <div> otherwise (key: <button> without handler inside <a> is invalid).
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
	return (
		<div className={[className].filter(Boolean).join(" ")} style={style}>
			{children}
			{onClick ? (
				<button
					type="button"
					className={styles.hit_area}
					style={{ inset: -padding }}
					aria-label={ariaLabel}
					aria-expanded={ariaExpanded}
					onClick={onClick}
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
