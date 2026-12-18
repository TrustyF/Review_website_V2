import styles from "./spinner.module.sass";

type Props = {
	// Small ring with no page-height wrapper, for in-place waits (search, load more, modal lists).
	inline?: boolean;
};

// Neutral loading indicator; skeleton mismatch reads more jarring than plain spinner.
export function Spinner({ inline = false }: Props) {
	if (inline) {
		return (
			<div className={`${styles.spinner} ${styles.inline}`} role="status" />
		);
	}
	return (
		<div className={styles.wrapper} role="status">
			<div className={styles.spinner} />
		</div>
	);
}
