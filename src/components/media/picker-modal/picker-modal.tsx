"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { Clickable } from "@/components/ui/clickable";
import { useScrollLock } from "@/lib/use-scroll-lock";
import styles from "./picker-modal.module.sass";

type Props = {
	// Kept mounted while closed so search state survives; this only toggles visibility.
	isOpen: boolean;
	onClose: () => void;
	header: ReactNode;
	children: ReactNode;
};

// Admin search-and-pick dialog shell (AssetBrowser, MediaBrowser): backdrop, panel, header with ×.
export function PickerModal({ isOpen, onClose, header, children }: Props) {
	useScrollLock(isOpen);
	return (
		<div className={styles.backdrop} hidden={!isOpen} onClick={onClose}>
			<div className={styles.panel} onClick={(e) => e.stopPropagation()}>
				<div className={styles.header}>
					{header}
					<Clickable
						className={styles.close}
						onClick={onClose}
						aria-label="Close">
						×
					</Clickable>
				</div>
				{children}
			</div>
		</div>
	);
}

export type PickerResult = { id: number; title: string; posterSrc: string };

type SearchProps<T extends PickerResult> = {
	// True while this step is on screen; refocuses the input then.
	active: boolean;
	query: string;
	onQueryChange: (query: string) => void;
	results: T[];
	isSearching: boolean;
	onPick: (result: T) => void;
	// Small overlay on a result's thumbnail, e.g. a seen badge.
	badge?: ((result: T) => ReactNode) | undefined;
};

export function PickerSearch<T extends PickerResult>({
	active,
	query,
	onQueryChange,
	results,
	isSearching,
	onPick,
	badge,
}: SearchProps<T>) {
	const inputRef = useRef<HTMLInputElement>(null);
	// The modal stays mounted, so autoFocus fires only once; refocus whenever this step shows.
	useEffect(() => {
		if (active) inputRef.current?.focus();
	}, [active]);

	return (
		<div className={styles.search}>
			<input
				ref={inputRef}
				className={styles.search_input}
				type="text"
				placeholder="Search a title…"
				value={query}
				onChange={(e) => onQueryChange(e.target.value)}
				autoFocus
			/>
			{isSearching && <div className={styles.status}>Searching…</div>}
			{!isSearching && query.trim() && results.length === 0 && (
				<div className={styles.status}>No matches.</div>
			)}
			<div className={styles.results}>
				{results.map((result) => (
					<Clickable
						key={result.id}
						className={styles.result}
						onClick={() => onPick(result)}>
						<span className={styles.poster_slot}>
							{/* Already served by our own poster route, so a plain <img> is enough for this small thumb. */}
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src={result.posterSrc} alt="" className={styles.poster} />
							{badge && <span className={styles.badge}>{badge(result)}</span>}
						</span>
						<span className={styles.title}>{result.title}</span>
					</Clickable>
				))}
			</div>
		</div>
	);
}
