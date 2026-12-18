import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./inline-chevron.module.sass";

// A chevron sized to the surrounding text and vertically centered on it, for links like "See all".
// "left" goes before the text, for back links.
export function InlineChevron({
	className,
	direction = "right",
}: {
	className?: string | undefined;
	direction?: "left" | "right";
}) {
	const Icon = direction === "left" ? ChevronLeft : ChevronRight;
	const base = `${styles.chevron} ${direction === "left" ? styles.left : ""}`;
	return (
		<Icon aria-hidden className={className ? `${base} ${className}` : base} />
	);
}
