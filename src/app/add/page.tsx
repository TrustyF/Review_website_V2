"use client";
import { FormEvent, KeyboardEvent, useRef, useState } from "react";
import { useAsyncAction } from "@/lib/use-async-action";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import { Spinner } from "@/components/ui/spinner/spinner";
import { Select } from "@/components/ui/select/select";
import { MediaType } from "@prisma/client";
import { type MediaKind, MEDIA_KINDS } from "@/lib/media-kind";
import {
	addMediaToLibrary,
	searchMediaSources,
} from "@/components/media/media-management/media-add/media-add-actions";
import { createManualMedia } from "@/components/media/media-management/media-add/manual-add-actions";
import {
	ADDABLE_TYPES,
	AddableType,
	MediaSearchResult,
} from "@/components/media/media-management/media-add/addable-types";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./add-media.module.sass";

// Covers every kind, not just AddableType, since manual entry needs no provider (e.g. SHORT).
const TYPE_LABELS: Record<MediaKind, string> = {
	[MediaType.MOVIE]: "Movie",
	SHORT: "Short",
	[MediaType.TVSHOW]: "TV Show",
	[MediaType.MANGA]: "Manga",
	[MediaType.COMIC]: "Comic",
	[MediaType.GAME]: "Game",
	[MediaType.BOOK]: "Book",
};

const ALL_MEDIA_TYPES = MEDIA_KINDS;

type Mode = "search" | "manual";

export default function AddMediaPage() {
	const router = useRouter();

	const [mode, setMode] = useState<Mode>("search");

	const [type, setType] = useState<AddableType>(MediaType.MOVIE);
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<MediaSearchResult[]>([]);
	const search = useAsyncAction();
	// The search the results came from; paging repeats it even if the box was edited since.
	const [searched, setSearched] = useState<{
		type: AddableType;
		query: string;
		page: number;
		hasMore: boolean;
	} | null>(null);
	// Bumped per search, so a slow older response can't replace newer results.
	const searchId = useRef(0);
	const [addingId, setAddingId] = useState<string | null>(null);
	const [addError, setAddError] = useState<string | null>(null);

	// Manual entry, for media no provider has (or has wrong).
	const [manualType, setManualType] = useState<MediaKind>(MediaType.MOVIE);
	const [manualTitle, setManualTitle] = useState("");
	const [manualOverview, setManualOverview] = useState("");
	const [manualReleaseDate, setManualReleaseDate] = useState("");
	const [manualPosterUrl, setManualPosterUrl] = useState("");
	const create = useAsyncAction();

	// Fires on Enter, not on every keystroke — a manual trigger instead of a debounced effect.
	function runSearch(searchType: AddableType, searchQuery: string, page = 1) {
		if (!searchQuery.trim()) return;
		const id = ++searchId.current;
		// A new search drops the old results; paging keeps them up until the next page lands.
		if (page === 1) {
			setResults([]);
			setSearched(null);
		}
		void search.run(async () => {
			const next = await searchMediaSources(searchType, searchQuery, page);
			if (id !== searchId.current) return;
			setResults(next.results);
			setSearched({
				type: searchType,
				query: searchQuery,
				page,
				hasMore: next.hasMore,
			});
		}, "Search failed. Try again.");
	}

	function goToPage(page: number) {
		if (!searched) return;
		window.scrollTo({ top: 0 });
		runSearch(searched.type, searched.query, page);
	}

	function handleQueryChange(value: string) {
		setQuery(value);
		if (!value.trim()) {
			searchId.current++;
			setResults([]);
			setSearched(null);
			search.setError(null);
		}
	}

	function handleQueryKeyDown(e: KeyboardEvent<HTMLInputElement>) {
		if (e.key === "Enter") runSearch(type, query);
		if (e.key === "Escape") handleQueryChange("");
	}

	async function handleAdd(result: MediaSearchResult) {
		setAddingId(result.externalId);
		setAddError(null);
		try {
			const mediaId = await addMediaToLibrary(type, result.externalId);
			router.push(`/media/${mediaId}`);
		} catch (err) {
			const reason = err instanceof Error ? err.message : String(err);
			setAddError(`Failed to add "${result.title}": ${reason}`);
			setAddingId(null);
		}
	}

	async function handleManualCreate(e: FormEvent) {
		e.preventDefault();
		if (!manualTitle.trim()) return;
		await create.run(
			async () => {
				const mediaId = await createManualMedia({
					type: manualType,
					title: manualTitle,
					overview: manualOverview.trim() || null,
					releaseDate: manualReleaseDate || null,
					posterUrl: manualPosterUrl.trim() || null,
				});
				router.push(`/media/${mediaId}`);
			},
			(err) =>
				`Failed to create: ${err instanceof Error ? err.message : String(err)}`,
			{ stayPendingOnSuccess: true },
		);
	}

	return (
		<div className={styles.wrapper}>
			<PageHeader className={styles.header} title="Add media" />

			<div className={styles.type_tabs}>
				{ADDABLE_TYPES.map((t) => (
					<Clickable
						key={t}
						className={styles.type_tab}
						data-active={mode === "search" && t === type}
						onClick={() => {
							setMode("search");
							setType(t);
							runSearch(t, query);
						}}>
						{TYPE_LABELS[t]}
					</Clickable>
				))}
				<Clickable
					className={styles.type_tab}
					data-active={mode === "manual"}
					onClick={() => setMode("manual")}>
					Manual
				</Clickable>
			</div>

			{mode === "manual" ? (
				<form className={styles.manual_form} onSubmit={handleManualCreate}>
					<div className={styles.manual_field}>
						Type
						<Select
							value={manualType}
							options={ALL_MEDIA_TYPES.map((t) => ({
								value: t,
								label: TYPE_LABELS[t],
							}))}
							onChange={setManualType}
							aria-label="Type"
						/>
					</div>
					<label className={styles.manual_field}>
						Title
						<input
							className={styles.manual_input}
							type="text"
							value={manualTitle}
							onChange={(e) => setManualTitle(e.target.value)}
							required
							autoFocus
						/>
					</label>
					<label className={styles.manual_field}>
						Overview
						<textarea
							className={styles.manual_textarea}
							value={manualOverview}
							onChange={(e) => setManualOverview(e.target.value)}
						/>
					</label>
					<label className={styles.manual_field}>
						Release date
						<input
							className={styles.manual_input}
							type="date"
							value={manualReleaseDate}
							onChange={(e) => setManualReleaseDate(e.target.value)}
						/>
					</label>
					<label className={styles.manual_field}>
						Poster URL
						<input
							className={styles.manual_input}
							type="text"
							placeholder="https://…"
							value={manualPosterUrl}
							onChange={(e) => setManualPosterUrl(e.target.value)}
						/>
					</label>
					{manualPosterUrl.trim() && (
						// Plain <img>, not next/image, since the host is an arbitrary pasted URL.
						// eslint-disable-next-line @next/next/no-img-element
						<img
							src={manualPosterUrl.trim()}
							alt=""
							className={styles.manual_poster_preview}
						/>
					)}
					{create.error && <div className={styles.error}>{create.error}</div>}
					<button
						type="submit"
						className={styles.add_button}
						disabled={create.pending || !manualTitle.trim()}>
						{create.pending ? "Creating…" : "Create"}
					</button>
				</form>
			) : (
				<>
					<input
						className={styles.search_input}
						type="text"
						placeholder={`Search for a ${TYPE_LABELS[type].toLowerCase()}…`}
						value={query}
						onChange={(e) => handleQueryChange(e.target.value)}
						onKeyDown={handleQueryKeyDown}
						onFocus={(e) => e.target.select()}
						autoFocus
					/>

					{search.error && <div className={styles.error}>{search.error}</div>}
					{addError && <div className={styles.error}>{addError}</div>}

					{search.pending && <Spinner inline />}

					<div className={styles.results}>
						{results.map((result) => (
							<div className={styles.result} key={result.externalId}>
								<Image
									src={result.posterSrc ?? "/posters/placeholder.jpg"}
									alt={result.title}
									width={200}
									height={300}
									className={styles.result_poster}
								/>
								<div className={styles.result_title}>{result.title}</div>
								{result.year && (
									<div className={styles.result_year}>{result.year}</div>
								)}
								{result.library ? (
									<>
										<div className={styles.in_library}>
											{result.library.isDeleted
												? "In library (soft-deleted)"
												: "In library"}
											{result.library.rating != null &&
												` · ${result.library.rating} ★`}
										</div>
										<Link
											href={`/media/${result.library.mediaId}`}
											className={styles.open_link}>
											Open
										</Link>
									</>
								) : (
									<Clickable
										className={styles.add_button}
										disabled={addingId === result.externalId}
										onClick={() => handleAdd(result)}>
										{addingId === result.externalId ? "Adding…" : "Add"}
									</Clickable>
								)}
							</div>
						))}
					</div>

					{!search.pending &&
						!search.error &&
						searched &&
						results.length === 0 && (
							<div className={styles.empty}>
								{searched.page > 1 ? "No more results" : "No results"} for
								&quot;{searched.query}&quot;.
							</div>
						)}

					{searched && (searched.page > 1 || searched.hasMore) && (
						<div className={styles.pager}>
							<Clickable
								className={styles.pager_button}
								disabled={search.pending || searched.page === 1}
								onClick={() => goToPage(searched.page - 1)}>
								Previous
							</Clickable>
							<span className={styles.pager_page}>Page {searched.page}</span>
							<Clickable
								className={styles.pager_button}
								disabled={search.pending || !searched.hasMore}
								onClick={() => goToPage(searched.page + 1)}>
								Next
							</Clickable>
						</div>
					)}
				</>
			)}
		</div>
	);
}
