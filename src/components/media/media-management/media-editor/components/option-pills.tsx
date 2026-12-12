import { Clickable } from "@/components/ui/clickable";
import styles from "../media-editor-modal.module.sass";

type Props<T extends string | number> = {
	options: readonly { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
	disabled?: boolean;
};

export function OptionPills<T extends string | number>({
	options,
	value,
	onChange,
	disabled = false,
}: Props<T>) {
	return (
		<div className={styles.pills}>
			{options.map((option) => {
				const isActive = option.value === value;
				return (
					<Clickable
						key={option.value}
						className={styles.pill}
						aria-pressed={isActive}
						data-active={isActive}
						disabled={disabled}
						onClick={() => {
							if (!isActive) onChange(option.value);
						}}>
						{option.label}
					</Clickable>
				);
			})}
		</div>
	);
}
