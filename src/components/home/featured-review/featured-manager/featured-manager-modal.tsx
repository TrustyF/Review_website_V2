"use client";
import { CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import {
	AdminPickerList,
	AdminPickerRow,
	AdminPickerSearch,
	AdminPickerStatus,
} from "@/components/admin/admin-picker/admin-picker";
import {
	AdminSheet,
	AdminSheetDivider,
	AdminSheetSection,
} from "@/components/admin/admin-sheet/admin-sheet";
import { Clickable } from "@/components/ui/clickable";
import { Spinner } from "@/components/ui/spinner/spinner";
import { useDebouncedSearch } from "@/lib/use-debounced-search";
import { useOutsideClick } from "@/lib/use-outside-click";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { useFeaturedManagerStore } from "./featured-manager-store";
import {
	FeaturedReviewSummary,
	getFeaturedReviews,
	searchUnfeaturedReviews,
	setFeaturedExpiry,
	setReviewFeatured,
} from "./featured-manager-actions";
import styles from "./featured-manager-modal.module.sass";

// null = featured until removed by hand.
const EXPIRY_OPTIONS: { label: string; days: number | null }[] = [
	{ label: "No expiry", days: null },
	{ label: "1 day", days: 1 },
	{ label: "3 days", days: 3 },
	{ label: "1 week", days: 7 },
	{ label: "2 weeks", days: 14 },
	{ label: "1 month", days: 30 },
];

function expiryLabel(featuredUntil: Date | null): string {
	if (!featuredUntil) return "No expiry";
	const date = featuredUntil.toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
	});
	return `Until ${date}`;
}

// Chip that opens a dropdown of durations. position: fixed, placed from the chip's rect on open,
// so the list's overflow can't clip it and nothing below shifts.
function ExpiryDropdown({
	featuredUntil,
	pending,
	onPick,
}: {
	featuredUntil: Date | null;
	pending: boolean;
	onPick: (days: number | null) => void;
}) {
	const [position, setPosition] = useState<CSSProperties | null>(null);
	const chipRef = useRef<HTMLDivElement>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setPosition(null), []);
	useOutsideClick([chipRef, menuRef], close, {
		enabled: position !== null,
		escapeToo: true,
	});

	// Scrolling would leave the fixed menu behind, so close instead of following.
	useEffect(() => {
		if (!position) return;
		document.addEventListener("scroll", close, true);
		return () => document.removeEventListener("scroll", close, true);
	}, [position, close]);

	function toggle() {
		if (position) return close();
		const rect = chipRef.current?.getBoundingClientRect();
		if (!rect) return;
		setPosition({
			top: rect.bottom + 4,
			right: window.innerWidth - rect.right,
		});
	}

	return (
		<>
			<Clickable
				ref={chipRef}
				className={styles.expiry_chip}
				aria-expanded={position !== null}
				data-set={featuredUntil !== null}
				data-open={position !== null}
				onClick={toggle}>
				{pending ? "Saving…" : expiryLabel(featuredUntil)}
			</Clickable>
			{position && (
				<div ref={menuRef} className={styles.expiry_menu} style={position}>
					{EXPIRY_OPTIONS.map((option) => (
						<Clickable
							key={option.label}
							className={styles.expiry_option}
							aria-current={option.days === null && featuredUntil === null}
							onClick={() => {
								close();
								onPick(option.days);
							}}>
							{option.label}
						</Clickable>
					))}
				</div>
			)}
		</>
	);
}

// Global admin tool for curating the homepage hero's featured set. Mounted once, unconditionally, in layout.tsx (like MediaEditorModal) so state survives between opens instead of resetting on remount.
export function FeaturedManagerModal() {
	const isOpen = useFeaturedManagerStore((s) => s.isOpen);
	const close = useFeaturedManagerStore((s) => s.close);

	const [featured, setFeatured] = useState<FeaturedReviewSummary[]>([]);
	const [isLoadingFeatured, setIsLoadingFeatured] = useState(false);

	const [query, setQuery] = useState("");
	const { results, setResults, isSearching } = useDebouncedSearch(
		query,
		searchUnfeaturedReviews,
	);

	// mediaId currently mid-request — disables just that row's button, not the whole modal.
	const [pendingId, setPendingId] = useState<number | null>(null);

	function refetchFeatured() {
		setIsLoadingFeatured(true);
		getFeaturedReviews()
			.then(setFeatured)
			.finally(() => setIsLoadingFeatured(false));
	}

	// Reloads the featured list fresh on every open, guarding against it going stale elsewhere while closed.
	// setState runs inside setTimeout (imperceptible 0ms) rather than directly in the effect body.
	useEffect(() => {
		if (!isOpen) return;
		const timeout = setTimeout(() => {
			setQuery("");
			refetchFeatured();
		}, 0);
		return () => clearTimeout(timeout);
	}, [isOpen]);

	useScrollLock(isOpen);

	if (!isOpen) return null;

	// Optimistic either direction: flips both lists immediately, then re-syncs from the server once the call settles rather than hand-rolling a rollback.
	function toggle(item: FeaturedReviewSummary, nextFeatured: boolean) {
		setPendingId(item.id);
		if (nextFeatured) {
			setFeatured((prev) => [...prev, item]);
			setResults((prev) => prev.filter((r) => r.id !== item.id));
		} else {
			setFeatured((prev) => prev.filter((f) => f.id !== item.id));
		}
		setReviewFeatured(item.id, nextFeatured)
			.catch(() => {})
			.finally(() => {
				setPendingId(null);
				refetchFeatured();
			});
	}

	// The server sets the date, so the row shows a placeholder until the refetch lands.
	function changeExpiry(item: FeaturedReviewSummary, days: number | null) {
		setPendingId(item.id);
		setFeaturedExpiry(item.id, days)
			.catch(() => {})
			.finally(() => {
				setPendingId(null);
				refetchFeatured();
			});
	}

	return (
		<AdminSheet title="Manage featured reviews" onClose={close}>
			<AdminSheetSection title="Currently featured">
				{isLoadingFeatured ? (
					<Spinner inline />
				) : featured.length === 0 ? (
					<AdminPickerStatus>Nothing featured right now.</AdminPickerStatus>
				) : (
					<AdminPickerList>
						{featured.map((item) => (
							<AdminPickerRow
								key={item.id}
								posterSrc={item.posterSrc}
								title={item.title}
								actionLabel="Remove"
								disabled={pendingId === item.id}
								onAction={() => toggle(item, false)}
								extra={
									<ExpiryDropdown
										featuredUntil={item.featuredUntil}
										pending={pendingId === item.id}
										onPick={(days) => changeExpiry(item, days)}
									/>
								}
							/>
						))}
					</AdminPickerList>
				)}
			</AdminSheetSection>

			<AdminSheetDivider />

			<AdminSheetSection title="Feature a review">
				<AdminPickerSearch
					value={query}
					onChange={setQuery}
					placeholder="Search reviewed titles…"
				/>
				{query.trim() &&
					(results.length > 0 ? (
						<AdminPickerList>
							{results.map((item) => (
								<AdminPickerRow
									key={item.id}
									posterSrc={item.posterSrc}
									title={item.title}
									actionLabel="Add"
									disabled={pendingId === item.id}
									onAction={() => toggle(item, true)}
								/>
							))}
						</AdminPickerList>
					) : (
						<AdminPickerStatus>
							{isSearching ? "Searching…" : "No matches."}
						</AdminPickerStatus>
					))}
			</AdminSheetSection>
		</AdminSheet>
	);
}
