import { db } from "@/server/db/client";
import { type MediaKind, mediaKindOf } from "@/lib/media-kind";
import { titleBase, titleStem } from "./collection-stem";

export type SuggestionMember = {
	id: number;
	title: string;
	kind: MediaKind;
	year: number | null;
	// Its current collection, when it already has one.
	collection: { id: number; name: string } | null;
};

export type CollectionSuggestion = {
	stem: string;
	// Proposed name for a new collection.
	name: string;
	// Existing collection the group mostly sits in; "Add to" it instead of creating one.
	target: { id: number; name: string } | null;
	members: SuggestionMember[];
};

// Too short to mean a franchise ("it", "up").
const MIN_STEM_LENGTH = 3;

// Titles sharing a name stem that aren't already one collection. Mixed-type groups first, since TMDB can't make those.
export async function loadCollectionSuggestions(): Promise<
	CollectionSuggestion[]
> {
	const [rows, dismissed] = await Promise.all([
		db.media.findMany({
			where: { isDeleted: false },
			select: {
				id: true,
				title: true,
				type: true,
				releaseDate: true,
				movie: { select: { format: true } },
				collection: { select: { id: true, name: true } },
			},
			orderBy: [{ releaseDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
		}),
		db.collectionSuggestionDismissal.findMany({ select: { stem: true } }),
	]);
	const dismissedStems = new Set(dismissed.map((d) => d.stem));

	const groups = new Map<string, typeof rows>();
	for (const row of rows) {
		const stem = titleStem(row.title);
		if (stem.length < MIN_STEM_LENGTH || dismissedStems.has(stem)) continue;
		groups.set(stem, [...(groups.get(stem) ?? []), row]);
	}

	const suggestions: CollectionSuggestion[] = [];
	for (const [stem, group] of groups) {
		if (group.length < 2) continue;
		const collectionIds = group.map((m) => m.collection?.id ?? null);
		// Already grouped together; nothing to suggest.
		if (
			collectionIds[0] != null &&
			collectionIds.every((id) => id === collectionIds[0])
		)
			continue;

		const counts = new Map<number, number>();
		for (const id of collectionIds)
			if (id != null) counts.set(id, (counts.get(id) ?? 0) + 1);
		const targetId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
		const target =
			group.find((m) => m.collection?.id === targetId)?.collection ?? null;

		const shortest = group.reduce((a, b) =>
			b.title.length < a.title.length ? b : a,
		);
		suggestions.push({
			stem,
			name: titleBase(shortest.title),
			target,
			members: group.map((m) => ({
				id: m.id,
				title: m.title,
				kind: mediaKindOf(m.type, m.movie?.format),
				year: m.releaseDate?.getUTCFullYear() ?? null,
				collection: m.collection,
			})),
		});
	}

	const kindCount = (s: CollectionSuggestion) =>
		new Set(s.members.map((m) => m.kind)).size;
	return suggestions.sort(
		(a, b) =>
			kindCount(b) - kindCount(a) ||
			b.members.length - a.members.length ||
			a.name.localeCompare(b.name),
	);
}
