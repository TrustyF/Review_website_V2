"use client";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import { errorMessageOr, useAsyncAction } from "@/lib/use-async-action";
import { collectionHref } from "@/components/collections/collection-href";
import {
	type CollectionOption,
	createCollection,
	getCollectionForMedia,
	renameCollection,
	searchCollections,
	setMediaCollection,
} from "@/components/collections/collection-admin-actions";
import editorStyles from "../media-editor-modal.module.sass";
import styles from "./collection-field.module.sass";
import { Spinner } from "@/components/ui/spinner/spinner";

const SEARCH_DEBOUNCE_MS = 200;

// Applies immediately, like Format: picking, creating or removing pins the title's collection.
export function CollectionField({ mediaId }: { mediaId: number }) {
	const [current, setCurrent] = useState<CollectionOption | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<CollectionOption[]>([]);
	const [renaming, setRenaming] = useState(false);
	const [nameDraft, setNameDraft] = useState("");
	const [nameFrDraft, setNameFrDraft] = useState("");
	const action = useAsyncAction();

	useEffect(() => {
		let cancelled = false;
		getCollectionForMedia(mediaId)
			.then((c) => {
				if (cancelled) return;
				setCurrent(c);
				setLoaded(true);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [mediaId]);

	useEffect(() => {
		if (!query.trim()) return;
		let cancelled = false;
		const timeout = setTimeout(() => {
			searchCollections(query)
				.then((rows) => {
					if (!cancelled) setResults(rows);
				})
				.catch(() => {});
		}, SEARCH_DEBOUNCE_MS);
		return () => {
			cancelled = true;
			clearTimeout(timeout);
		};
	}, [query]);

	async function apply(change: () => Promise<CollectionOption | null>) {
		await action.run(async () => {
			setCurrent(await change());
			setQuery("");
			setResults([]);
			setRenaming(false);
		}, errorMessageOr("Couldn't update the collection."));
	}

	function startRename(c: CollectionOption) {
		setNameDraft(c.name);
		setNameFrDraft(c.nameFr ?? "");
		setRenaming(true);
	}

	const trimmed = query.trim();
	const exactMatch = results.some(
		(r) => r.name.toLowerCase() === trimmed.toLowerCase(),
	);

	return (
		<div className={editorStyles.field}>
			<span className={editorStyles.label}>
				Collection{" "}
				<span className={editorStyles.label_note}>· saves right away</span>
			</span>
			{!loaded ? (
				<Spinner inline />
			) : current && !renaming ? (
				<div className={styles.current}>
					<Link href={collectionHref(current.id)} className={styles.name}>
						{current.name}
					</Link>
					<span className={styles.muted}>
						{current.isManual ? "manual" : "TMDB"} · {current.size}
					</span>
					{current.isManual && (
						<Clickable
							className={styles.action}
							onClick={() => startRename(current)}>
							Rename
						</Clickable>
					)}
					<Clickable
						className={styles.action}
						disabled={action.pending}
						onClick={() => apply(() => setMediaCollection(mediaId, null))}>
						Remove
					</Clickable>
				</div>
			) : null}
			{current && renaming && (
				<div className={styles.rename}>
					<input
						type="text"
						className={editorStyles.input}
						placeholder="Name"
						value={nameDraft}
						onChange={(e) => setNameDraft(e.target.value)}
					/>
					<input
						type="text"
						className={editorStyles.input}
						placeholder="French name (optional)"
						value={nameFrDraft}
						onChange={(e) => setNameFrDraft(e.target.value)}
					/>
					<div className={styles.current}>
						<Clickable
							className={styles.action}
							disabled={action.pending}
							onClick={() =>
								apply(async () => {
									await renameCollection(current.id, nameDraft, nameFrDraft);
									return getCollectionForMedia(mediaId);
								})
							}>
							Save name
						</Clickable>
						<Clickable
							className={styles.action}
							onClick={() => setRenaming(false)}>
							Cancel
						</Clickable>
					</div>
				</div>
			)}
			{loaded && !renaming && (
				<input
					type="text"
					className={editorStyles.input}
					placeholder={
						current
							? "Move to another collection…"
							: "Find or create a collection…"
					}
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					onKeyDown={(e) => {
						if (e.key !== "Escape" || !query) return;
						// Clears the search; the editor skips an Escape that's already handled.
						e.preventDefault();
						setQuery("");
					}}
				/>
			)}
			{trimmed && !renaming && (
				<ul className={styles.results}>
					{results
						.filter((r) => r.id !== current?.id)
						.map((r) => (
							<li key={r.id}>
								<Clickable
									className={styles.result}
									disabled={action.pending}
									onClick={() =>
										apply(() => setMediaCollection(mediaId, r.id))
									}>
									{r.name}
									<span className={styles.muted}>
										{r.isManual ? "manual" : "TMDB"} · {r.size}
									</span>
								</Clickable>
							</li>
						))}
					{!exactMatch && (
						<li>
							<Clickable
								className={styles.result}
								disabled={action.pending}
								onClick={() =>
									apply(() => createCollection(trimmed, null, [mediaId]))
								}>
								Create “{trimmed}”
							</Clickable>
						</li>
					)}
				</ul>
			)}
			{action.error && (
				<span className={editorStyles.error}>{action.error}</span>
			)}
		</div>
	);
}
