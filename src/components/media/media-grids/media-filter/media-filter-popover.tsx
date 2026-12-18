"use client";
import { useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Filter } from "lucide-react";
import { MediaCardRecord } from "@/components/media/types";
import {
	availableFilterFields,
	collectGenres,
	DIFFICULTY_LEVELS,
	EMPTY_MEDIA_FILTER,
	isFilterActive,
	MediaFilterState,
} from "@/components/media/media-grids/media-filter/media-filter";
import { DualRangeSlider } from "@/components/media/media-grids/media-filter/dual-range-slider";
import { formatRuntime } from "@/components/media/primitives/runtime";
import { useOutsideClick } from "@/lib/use-outside-click";
import { Hitbox } from "@/components/ui/hitbox";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "./media-filter-popover.module.sass";

type Props = {
	// The full, unfiltered media, used to derive which genres/fields are worth offering (e.g. no Runtime slider for a page of only games).
	media: MediaCardRecord[];
	filter: MediaFilterState;
	onChange: (next: MediaFilterState) => void;
	// Off where it can't help (the Seen and Watchlist pages); otherwise shown to signed-in viewers.
	allowHideSeen?: boolean | undefined;
};

// Rating scale matches the review editor's rating input — 0-10, half-point steps.
const RATING_MIN = 0;
const RATING_MAX = 10;
const RATING_STEP = 0.5;

// 210 rounds up past the longest runtime in the collection (206m) with a little headroom.
const RUNTIME_MIN = 0;
const RUNTIME_MAX = 210;
const RUNTIME_STEP = 5;

function formatRating(value: number): string {
	return value.toFixed(1);
}

// formatRuntime returns null for a falsy runtime, but 0 is a legitimate slider position here, so fill it in.
function formatRuntimeLabel(value: number): string {
	return formatRuntime(value) ?? "0m";
}

// Generic filter trigger + popover for any media grid; the caller owns filter state and applies matchesMediaFilter itself.
export function MediaFilterPopover({
	media,
	filter,
	onChange,
	allowHideSeen = true,
}: Props) {
	const dict = useDictionary();
	const { status } = useSession();
	const showHideSeen = allowHideSeen && status === "authenticated";
	const [isOpen, setIsOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	const availableGenres = useMemo(() => collectGenres(media), [media]);
	const availableFields = useMemo(() => availableFilterFields(media), [media]);

	useOutsideClick(containerRef, () => setIsOpen(false), {
		enabled: isOpen,
		escapeToo: true,
	});

	const activeCount =
		filter.includedGenres.size +
		(filter.minRating != null ? 1 : 0) +
		(filter.maxRating != null ? 1 : 0) +
		(filter.minRuntime != null ? 1 : 0) +
		(filter.maxRuntime != null ? 1 : 0) +
		filter.includedDifficulties.size +
		(filter.hideSeen ? 1 : 0);

	function toggleGenre(genre: string) {
		const next = new Set(filter.includedGenres);
		if (next.has(genre)) next.delete(genre);
		else next.add(genre);
		onChange({ ...filter, includedGenres: next });
	}

	function toggleDifficulty(value: number) {
		const next = new Set(filter.includedDifficulties);
		if (next.has(value)) next.delete(value);
		else next.add(value);
		onChange({ ...filter, includedDifficulties: next });
	}

	return (
		<div className={styles.wrapper} ref={containerRef}>
			<Hitbox
				className={styles.trigger_hitbox}
				onClick={() => setIsOpen((v) => !v)}
				aria-label={dict.media.filter.ariaLabel}
				aria-expanded={isOpen}
				padding={15}>
				<div
					className={
						isOpen ? `${styles.trigger} ${styles.trigger_open}` : styles.trigger
					}>
					<Filter size={16} />
					{activeCount > 0 && (
						<span className={styles.count_badge}>{activeCount}</span>
					)}
				</div>
			</Hitbox>
			{isOpen && (
				<div className={styles.popover}>
					{showHideSeen && (
						<div className={styles.section}>
							<label className={styles.label}>
								<input
									type="checkbox"
									checked={filter.hideSeen}
									onChange={(e) =>
										onChange({ ...filter, hideSeen: e.target.checked })
									}
								/>
								{dict.media.filter.hideSeen}
							</label>
						</div>
					)}

					{availableFields.has("rating") && (
						<div className={styles.section}>
							<div className={styles.section_title}>
								{dict.media.filter.rating}
							</div>
							<DualRangeSlider
								min={RATING_MIN}
								max={RATING_MAX}
								step={RATING_STEP}
								formatValue={formatRating}
								value={[
									filter.minRating ?? RATING_MIN,
									filter.maxRating ?? RATING_MAX,
								]}
								onChange={([lo, hi]) =>
									onChange({
										...filter,
										minRating: lo <= RATING_MIN ? null : lo,
										maxRating: hi >= RATING_MAX ? null : hi,
									})
								}
							/>
						</div>
					)}

					{availableFields.has("runtime") && (
						<div className={styles.section}>
							<div className={styles.section_title}>
								{dict.media.filter.runtime}
							</div>
							<DualRangeSlider
								min={RUNTIME_MIN}
								max={RUNTIME_MAX}
								step={RUNTIME_STEP}
								formatValue={formatRuntimeLabel}
								value={[
									filter.minRuntime ?? RUNTIME_MIN,
									filter.maxRuntime ?? RUNTIME_MAX,
								]}
								onChange={([lo, hi]) =>
									onChange({
										...filter,
										minRuntime: lo <= RUNTIME_MIN ? null : lo,
										maxRuntime: hi >= RUNTIME_MAX ? null : hi,
									})
								}
							/>
						</div>
					)}

					{availableFields.has("genre") && availableGenres.length > 0 && (
						<div className={styles.section}>
							<div className={styles.section_title}>
								{dict.media.filter.genres}
							</div>
							<ul className={styles.checkbox_list}>
								{availableGenres.map((genre) => (
									<li key={genre}>
										<label className={styles.label}>
											<input
												type="checkbox"
												checked={filter.includedGenres.has(genre)}
												onChange={() => toggleGenre(genre)}
											/>
											{genre}
										</label>
									</li>
								))}
							</ul>
						</div>
					)}

					{availableFields.has("difficulty") && (
						<div className={styles.section}>
							<div className={styles.section_title}>
								{dict.media.filter.difficulty}
							</div>
							<ul className={styles.checkbox_list}>
								{DIFFICULTY_LEVELS.map((level) => (
									<li key={level.value}>
										<label className={styles.label}>
											<input
												type="checkbox"
												checked={filter.includedDifficulties.has(level.value)}
												onChange={() => toggleDifficulty(level.value)}
											/>
											{
												[
													dict.media.filter.difficultyLevels.easy,
													dict.media.filter.difficultyLevels.medium,
													dict.media.filter.difficultyLevels.hard,
												][level.value]
											}
										</label>
									</li>
								))}
							</ul>
						</div>
					)}

					{isFilterActive(filter) && (
						<button
							type="button"
							className={styles.clear_button}
							onClick={() => onChange(EMPTY_MEDIA_FILTER)}>
							{dict.media.filter.clearFilters}
						</button>
					)}
				</div>
			)}
		</div>
	);
}
