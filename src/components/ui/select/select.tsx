"use client";
import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useOutsideClick } from "@/lib/use-outside-click";
import styles from "./select.module.sass";

export type SelectOption<T extends string> = { value: T; label: string };

type Props<T extends string> = {
	value: T;
	options: SelectOption<T>[];
	onChange: (next: T) => void;
	// Shown when value matches no option.
	placeholder?: string | undefined;
	className?: string | undefined;
	"aria-label"?: string | undefined;
};

// Native <select> replacement; the panel and options match SortPopover's.
export function Select<T extends string>({
	value,
	options,
	onChange,
	placeholder,
	className,
	"aria-label": ariaLabel,
}: Props<T>) {
	const [isOpen, setIsOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	useOutsideClick(containerRef, () => setIsOpen(false), {
		enabled: isOpen,
		escapeToo: true,
	});

	const current = options.find((option) => option.value === value);

	return (
		<div
			className={[styles.wrapper, className].filter(Boolean).join(" ")}
			ref={containerRef}>
			<Clickable
				className={styles.trigger}
				aria-label={ariaLabel}
				aria-expanded={isOpen}
				onClick={() => setIsOpen((v) => !v)}>
				<span className={current ? styles.value : styles.placeholder}>
					{current?.label ?? placeholder}
				</span>
				<ChevronDown size={14} className={styles.chevron} />
			</Clickable>
			{isOpen && (
				<div className={styles.panel}>
					{options.map((option) => (
						<Clickable
							key={option.value}
							className={styles.option}
							aria-current={option.value === value}
							onClick={() => {
								onChange(option.value);
								setIsOpen(false);
							}}>
							{option.label}
						</Clickable>
					))}
				</div>
			)}
		</div>
	);
}
