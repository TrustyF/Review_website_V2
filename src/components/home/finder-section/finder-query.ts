import { mediaKindWhere } from "@/lib/media-kind";
import { EnrichmentStatus, Prisma } from "@prisma/client";
import { dbPublic } from "@/server/db/client";
import { toPosterSrc } from "@/server/resolvers/asset-paths";
import { sample } from "@/components/home/home-rotation";
import {
	FINDER_MIN_RATING,
	type FinderStack,
	type FinderType,
} from "./finder-types";

// Posters per stack, same as the lists section.
const STACK_SIZE = 4;

// Rated well enough and has a poster to stack.
function whereFor(type: FinderType): Prisma.MediaWhereInput {
	return {
		...mediaKindWhere(type),
		enrichmentStatus: EnrichmentStatus.DONE,
		isAdult: false,
		posterPath: { not: null },
		review: { rating: { gte: FINDER_MIN_RATING } },
	};
}

// A random handful, best-rated in front; skips `excludeIds` unless that leaves too few.
async function loadStack(
	type: FinderType,
	excludeIds: ReadonlySet<number>,
): Promise<FinderStack | null> {
	const pool = await dbPublic.media.findMany({
		where: whereFor(type),
		select: { id: true },
	});
	const all = pool.map((m) => m.id);
	const fresh = all.filter((id) => !excludeIds.has(id));
	const ids = sample(fresh.length >= STACK_SIZE ? fresh : all, STACK_SIZE);
	if (ids.length === 0) return null;

	const raw = await dbPublic.media.findMany({
		where: { id: { in: ids } },
		select: {
			id: true,
			title: true,
			titleFr: true,
			posterPath: true,
			review: { select: { rating: true } },
		},
	});
	const items = raw
		.sort((a, b) => (b.review?.rating ?? 0) - (a.review?.rating ?? 0))
		.map((m) => ({
			id: m.id,
			title: m.title,
			titleFr: m.titleFr,
			posterSrc: toPosterSrc(m.id, m.posterPath),
		}));
	return { type, items };
}

// Movies, shows, then games or manga at random (the other if the first has none).
export async function loadFinderStacks(
	excludeIds: number[] = [],
): Promise<FinderStack[]> {
	const exclude = new Set(excludeIds);
	const [third, fallback] = sample<FinderType>(["GAME", "MANGA"], 2) as [
		FinderType,
		FinderType,
	];
	const [movies, shows, picked] = await Promise.all([
		loadStack("MOVIE", exclude),
		loadStack("TVSHOW", exclude),
		loadStack(third, exclude),
	]);
	const last = picked ?? (await loadStack(fallback, exclude));
	return [movies, shows, last].filter((stack) => stack !== null);
}
