import { Clickable } from "@/components/ui/clickable";
import type { SectionIcon } from "@/components/home/home-section-header";
import styles from "./explore-pill.module.sass";

// Secondary action: outlined pill, icon before the label.
export function ExplorePill({
	icon: Icon,
	label,
	onClick,
	pressed,
}: {
	icon: SectionIcon;
	label: string;
	onClick: () => void;
	pressed?: boolean;
}) {
	return (
		<Clickable
			className={styles.pill}
			onClick={onClick}
			{...(pressed !== undefined && { "aria-pressed": pressed })}>
			<Icon size={15} className={`${styles.icon}`} />
			{label}
		</Clickable>
	);
}
