"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import {
	AdminPickerList,
	AdminPickerRow,
	AdminPickerSearch,
	AdminPickerStatus,
} from "@/components/admin/admin-picker/admin-picker";
import { Clickable } from "@/components/ui/clickable";
import { useDebouncedSearch } from "@/lib/use-debounced-search";
import {
	DigestReviewSummary,
	getDigestReviews,
	getSuggestedDigestReviews,
	searchDigestCandidates,
	setReviewInDigest,
} from "./digest-reviews-actions";
import styles from "./digest.module.sass";
import { Spinner } from "@/components/ui/spinner/spinner";

// Poster-only tile for the selected grid — title is a hover tooltip, remove is an overlay button.
function PosterTile({
	item,
	onRemove,
	pending,
}: {
	item: DigestReviewSummary;
	onRemove: () => void;
	pending: boolean;
}) {
	return (
		<div className={styles.poster_tile} title={item.title}>
			<Image
				src={item.posterSrc}
				alt={item.title}
				fill
				sizes="80px"
				className={styles.poster_tile_image}
			/>
			<Clickable
				className={styles.poster_remove}
				aria-label={`Remove ${item.title}`}
				disabled={pending}
				onClick={onRemove}>
				×
			</Clickable>
		</div>
	);
}

type Props = {
	// Bumped by the parent to force a refetch, e.g. after "Clear override" resets selections server-side.
	refreshSignal?: number;
};

// Picks which reviews populate the digest email's "latest reviews" section,
// replacing the old auto-pick-from-the-past-week behavior.
export function DigestReviewsPanel({ refreshSignal }: Props) {
	const [selected, setSelected] = useState<DigestReviewSummary[]>([]);
	const [isLoading, setIsLoading] = useState(true);

	const [suggested, setSuggested] = useState<DigestReviewSummary[]>([]);
	const [isLoadingSuggested, setIsLoadingSuggested] = useState(true);

	const [query, setQuery] = useState("");
	const { results, setResults, isSearching } = useDebouncedSearch(
		query,
		searchDigestCandidates,
	);

	const [pendingId, setPendingId] = useState<number | null>(null);
	const [isSuggestedOpen, setIsSuggestedOpen] = useState(false);

	function refetchSelected() {
		setIsLoading(true);
		getDigestReviews()
			.then(setSelected)
			.finally(() => setIsLoading(false));
	}

	function refetchSuggested() {
		setIsLoadingSuggested(true);
		getSuggestedDigestReviews()
			.then(setSuggested)
			.finally(() => setIsLoadingSuggested(false));
	}

	// setState runs inside setTimeout (imperceptible 0ms), not directly in the
	// effect body — same workaround as featured-manager-modal.tsx.
	useEffect(() => {
		const timeout = setTimeout(() => {
			refetchSelected();
			refetchSuggested();
		}, 0);
		return () => clearTimeout(timeout);
	}, [refreshSignal]);

	// Optimistic either direction: flips lists immediately, re-syncs once the call settles.
	function toggle(item: DigestReviewSummary, next: boolean) {
		setPendingId(item.id);
		if (next) {
			setSelected((prev) => [item, ...prev]);
			setResults((prev) => prev.filter((r) => r.id !== item.id));
			setSuggested((prev) => prev.filter((s) => s.id !== item.id));
		} else {
			setSelected((prev) => prev.filter((s) => s.id !== item.id));
		}
		setReviewInDigest(item.id, next)
			.catch(() => {})
			.finally(() => {
				setPendingId(null);
				refetchSelected();
				refetchSuggested();
			});
	}

	return (
		<div className={styles.reviews_panel}>
			<h2 className={styles.section_heading}>Latest reviews</h2>

			{isLoading ? (
				<Spinner inline />
			) : selected.length === 0 ? (
				<div className={styles.send_description}>
					Nothing selected — this section will be empty in the digest.
				</div>
			) : (
				<div className={styles.poster_grid}>
					{selected.map((item) => (
						<PosterTile
							key={item.id}
							item={item}
							pending={pendingId === item.id}
							onRemove={() => toggle(item, false)}
						/>
					))}
				</div>
			)}

			{!isLoadingSuggested && suggested.length > 0 && (
				<>
					<Clickable
						className={styles.subsection_toggle}
						onClick={() => setIsSuggestedOpen((open) => !open)}
						aria-pressed={isSuggestedOpen}>
						<h3 className={styles.subsection_heading}>
							Suggested ({suggested.length})
						</h3>
						<span className={styles.subsection_chevron}>
							{isSuggestedOpen ? "▾" : "▸"}
						</span>
					</Clickable>
					{isSuggestedOpen && (
						<AdminPickerList>
							{suggested.map((item) => (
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
					)}
				</>
			)}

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
		</div>
	);
}
