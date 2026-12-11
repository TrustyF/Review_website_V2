import { ChevronRight } from "lucide-react";
import styles from "./inline-chevron.module.sass";

// A chevron sized to the surrounding text and vertically centered on it, for links like "See all".
export function InlineChevron({
	className,
}: {
	className?: string | undefined;
}) {
	return (
		<ChevronRight
			aria-hidden
			className={className ? `${styles.chevron} ${className}` : styles.chevron}
		/>
	);
}
