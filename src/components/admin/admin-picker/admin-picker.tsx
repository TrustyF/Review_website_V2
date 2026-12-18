"use client";
import type { ReactNode } from "react";
import Image from "next/image";
import { Clickable } from "@/components/ui/clickable";
import styles from "./admin-picker.module.sass";

// Pieces for admin "search, then add or remove" lists (featured reviews, home highlight, digest).

export function AdminPickerSearch({
	value,
	onChange,
	placeholder,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
}) {
	return (
		<input
			type="text"
			className={styles.search_input}
			placeholder={placeholder}
			value={value}
			onChange={(e) => onChange(e.target.value)}
		/>
	);
}

export function AdminPickerList({
	children,
	tall = false,
}: {
	children: ReactNode;
	tall?: boolean;
}) {
	return (
		<ul className={styles.list} data-tall={tall}>
			{children}
		</ul>
	);
}

export function AdminPickerStatus({ children }: { children: ReactNode }) {
	return <div className={styles.status}>{children}</div>;
}

type RowProps = {
	title: string;
	detail?: string | undefined;
	// Poster thumbnail; without one, `icon` sits in a tinted square instead.
	posterSrc?: string | null | undefined;
	icon?: ReactNode;
	// Sits before the action button.
	extra?: ReactNode;
	actionLabel: string;
	onAction: () => void;
	disabled?: boolean | undefined;
};

export function AdminPickerRow({
	title,
	detail,
	posterSrc,
	icon,
	extra,
	actionLabel,
	onAction,
	disabled,
}: RowProps) {
	return (
		<li className={styles.row}>
			{posterSrc ? (
				<Image
					src={posterSrc}
					alt=""
					width={40}
					height={60}
					className={styles.poster}
				/>
			) : (
				<div className={styles.icon}>{icon}</div>
			)}
			<span className={styles.title}>
				{title}
				{detail && <span className={styles.detail}>{detail}</span>}
			</span>
			{extra}
			<Clickable
				className={styles.action}
				disabled={disabled}
				onClick={onAction}>
				{actionLabel}
			</Clickable>
		</li>
	);
}
