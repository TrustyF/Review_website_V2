"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import { errorMessageOr, useAsyncAction } from "@/lib/use-async-action";
import type { MediaKind } from "@/lib/media-kind";
import { collectionHref } from "@/components/collections/collection-href";
import {
	addToCollection,
	createCollection,
	dismissCollectionSuggestion,
} from "@/components/collections/collection-admin-actions";
import type { CollectionSuggestion } from "@/server/collections/collection-suggestions";
import styles from "./collection-suggestions.module.sass";
import { Checkbox } from "@/components/ui/checkbox/checkbox";

const KIND_LABELS: Record<MediaKind, string> = {
	MOVIE: "Movie",
	SHORT: "Short",
	TVSHOW: "TV",
	MANGA: "Manga",
	COMIC: "Comic",
	GAME: "Game",
	BOOK: "Book",
};

export function CollectionSuggestionsClient({
	suggestions,
}: {
	suggestions: CollectionSuggestion[];
}) {
	const mixed = suggestions.filter(
		(s) => new Set(s.members.map((m) => m.kind)).size > 1,
	).length;
	return (
		<div className={styles.wrapper}>
			<div className={styles.header}>
				<div>
					<h1 className={styles.title}>Collection suggestions</h1>
					<p className={styles.subtitle}>
						Titles sharing a name that aren&apos;t grouped yet. Untick the ones
						that don&apos;t belong, then create or dismiss.
					</p>
				</div>
				<span className={styles.count}>
					{suggestions.length} groups · {mixed} mixing types
				</span>
			</div>
			{suggestions.length === 0 ? (
				<p className={styles.empty}>Nothing left to suggest.</p>
			) : (
				<ul className={styles.list}>
					{suggestions.map((s) => (
						<SuggestionCard key={s.stem} suggestion={s} />
					))}
				</ul>
			)}
		</div>
	);
}

function SuggestionCard({ suggestion }: { suggestion: CollectionSuggestion }) {
	const { target, members } = suggestion;
	const router = useRouter();
	const action = useAsyncAction();
	const [name, setName] = useState(suggestion.name);
	// Titles already in some other collection start unticked, so a TMDB grouping isn't broken by accident.
	const [picked, setPicked] = useState(
		() =>
			new Set(
				members
					.filter((m) => !m.collection || m.collection.id === target?.id)
					.map((m) => m.id),
			),
	);

	function toggle(id: number) {
		setPicked((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	async function run(change: () => Promise<unknown>) {
		const ok = await action.run(async () => {
			await change();
		}, errorMessageOr("That didn't work. Try again."));
		if (ok) router.refresh();
	}

	const ids = [...picked];
	const toAdd = ids.filter(
		(id) => members.find((m) => m.id === id)?.collection?.id !== target?.id,
	);

	return (
		<li className={styles.card}>
			<input
				type="text"
				className={styles.name_input}
				value={name}
				onChange={(e) => setName(e.target.value)}
				aria-label="Collection name"
			/>
			<ul className={styles.members}>
				{members.map((m) => (
					<li key={m.id}>
						<Checkbox
							className={styles.member}
							checked={picked.has(m.id)}
							onChange={() => toggle(m.id)}>
							<span className={styles.kind}>{KIND_LABELS[m.kind]}</span>
							<Link href={`/media/${m.id}`} className={styles.member_title}>
								{m.title}
							</Link>
							{m.year && <span className={styles.muted}>{m.year}</span>}
							{m.collection && (
								<Link
									href={collectionHref(m.collection.id)}
									className={styles.in_collection}>
									in {m.collection.name}
								</Link>
							)}
						</Checkbox>
					</li>
				))}
			</ul>
			<div className={styles.actions}>
				{target && (
					<Clickable
						className={styles.primary}
						disabled={action.pending || toAdd.length === 0}
						onClick={() => run(() => addToCollection(target.id, toAdd))}>
						Add {toAdd.length} to {target.name}
					</Clickable>
				)}
				<Clickable
					className={target ? styles.secondary : styles.primary}
					disabled={action.pending || ids.length < 2}
					onClick={() => run(() => createCollection(name, null, ids))}>
					Create “{name.trim()}” with {ids.length}
				</Clickable>
				<Clickable
					className={styles.secondary}
					disabled={action.pending}
					onClick={() =>
						run(() => dismissCollectionSuggestion(suggestion.stem))
					}>
					Dismiss
				</Clickable>
				{action.error && <span className={styles.error}>{action.error}</span>}
			</div>
		</li>
	);
}
