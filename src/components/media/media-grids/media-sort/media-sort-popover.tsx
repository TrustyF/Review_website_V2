"use client";
import { ReactNode, useRef, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import {
	MediaSortOption,
	SORT_OPTIONS,
} from "@/components/media/media-grids/media-sort/media-sort";
import { MediaSortIcon } from "@/components/media/media-grids/media-sort/media-sort-icon";
import { useOutsideClick } from "@/lib/use-outside-click";
import { Hitbox } from "@/components/ui/hitbox";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./media-sort-popover.module.sass";

type SortPopoverOption<T extends string> = {
	value: T;
	label: string;
	icon: ReactNode;
};

type SortPopoverProps<T extends string> = {
	sort: T;
	onChange: (next: T) => void;
	options: SortPopoverOption<T>[];
	// The dot on the trigger marks "not this one".
	defaultValue: T;
};

// Sibling to MediaFilterPopover, but single-select: no clear affordance or count badge, just a dot marking "not the default".
export function SortPopover<T extends string>({
	sort,
	onChange,
	options,
	defaultValue,
}: SortPopoverProps<T>) {
	const dict = useDictionary();
	const [isOpen, setIsOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	useOutsideClick(containerRef, () => setIsOpen(false), {
		enabled: isOpen,
		escapeToo: true,
	});

	return (
		<div className={styles.wrapper} ref={containerRef}>
			<Hitbox
				className={styles.trigger_hitbox}
				onClick={() => setIsOpen((v) => !v)}
				aria-label={dict.media.sort.ariaLabel}
				aria-expanded={isOpen}
				padding={15}>
				<div
					className={
						isOpen ? `${styles.trigger} ${styles.trigger_open}` : styles.trigger
					}>
					<ArrowUpDown size={16} />
					{sort !== defaultValue && <span className={styles.active_dot} />}
				</div>
			</Hitbox>
			{isOpen && (
				<div className={styles.popover}>
					{options.map((option) => {
						function select() {
							onChange(option.value);
							setIsOpen(false);
						}
						return (
							<span
								key={option.value}
								className={styles.option}
								role="button"
								tabIndex={0}
								aria-current={option.value === sort ? "true" : undefined}
								onClick={select}
								onKeyDown={(e) => {
									if (e.key !== "Enter" && e.key !== " ") return;
									e.preventDefault();
									select();
								}}>
								{option.icon}
								{option.label}
							</span>
						);
					})}
				</div>
			)}
		</div>
	);
}

type Props = {
	sort: MediaSortOption;
	onChange: (next: MediaSortOption) => void;
};

// The catalog pages' sort: rating tiers, or grouped by year.
export function MediaSortPopover({ sort, onChange }: Props) {
	const dict = useDictionary();
	const sortLabels: Record<MediaSortOption, string> = {
		rating: dict.media.sort.rating,
		releaseDate: dict.media.sort.releaseDate,
		watchedDate: dict.media.sort.watchedDate,
	};
	return (
		<SortPopover
			sort={sort}
			onChange={onChange}
			defaultValue="rating"
			options={SORT_OPTIONS.map((option) => ({
				value: option.value,
				label: sortLabels[option.value],
				icon: <MediaSortIcon option={option.value} />,
			}))}
		/>
	);
}
