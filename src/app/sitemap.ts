import type { MetadataRoute } from "next";
import { dbPublic } from "@/server/db/client";
import { EnrichmentStatus } from "@prisma/client";
import { SITE_URL } from "@/lib/site-url";
import { collectionHref } from "@/components/collections/collection-media";

// Rendered per request so `next build` never needs a reachable database.
export const dynamic = "force-dynamic";

// Static, publicly-browsable routes — excludes auth/account/admin/dev pages.
const STATIC_ROUTES = [
	"",
	"/movies",
	"/tv",
	"/shorts",
	"/books",
	"/comics",
	"/games",
	"/manga",
	"/reviews",
	"/stats",
	"/explore",
	"/hidden-gems",
	"/recently-added",
	"/recent-releases",
	"/recently-read",
	"/recently-played",
	"/watchlisted",
];

// Keeps the latest date per key — hub pages are as fresh as their newest media.
function bumpLatest(
	map: Map<string, Date | undefined>,
	key: string,
	date: Date | undefined,
) {
	const current = map.get(key);
	if (!map.has(key) || (date && (!current || date > current)))
		map.set(key, date);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const media = await dbPublic.media.findMany({
		where: { enrichmentStatus: EnrichmentStatus.DONE, isAdult: false },
		select: {
			id: true,
			updateDate: true,
			createDate: true,
			originCountry: { select: { countryCode2: true } },
			mediaGenres: { select: { genre: { select: { name: true } } } },
			collectionId: true,
		},
	});

	let latestOverall: Date | undefined;
	const latestByGenre = new Map<string, Date | undefined>();
	const latestByCountry = new Map<string, Date | undefined>();
	const latestByCollection = new Map<string, Date | undefined>();
	const collectionSizes = new Map<string, number>();
	const mediaEntries: MetadataRoute.Sitemap = [];

	for (const item of media) {
		const date = item.updateDate ?? item.createDate ?? undefined;
		mediaEntries.push({
			url: `${SITE_URL}/media/${item.id}`,
			lastModified: date,
		});
		if (date && (!latestOverall || date > latestOverall)) latestOverall = date;
		for (const { genre } of item.mediaGenres)
			bumpLatest(latestByGenre, genre.name, date);
		const code = item.originCountry?.countryCode2;
		if (code) bumpLatest(latestByCountry, code.toLowerCase(), date);
		const { collectionId } = item;
		if (collectionId != null) {
			const key = String(collectionId);
			bumpLatest(latestByCollection, key, date);
			collectionSizes.set(key, (collectionSizes.get(key) ?? 0) + 1);
		}
	}

	return [
		...STATIC_ROUTES.map((route) => ({
			url: `${SITE_URL}${route}`,
			lastModified: latestOverall,
		})),
		...[...latestByGenre].map(([name, date]) => ({
			url: `${SITE_URL}/genre/${encodeURIComponent(name)}`,
			lastModified: date,
		})),
		...[...latestByCountry].map(([code, date]) => ({
			url: `${SITE_URL}/country/${code}`,
			lastModified: date,
		})),
		// Single-entry collections are never linked from a media page, so they stay out too.
		...[...latestByCollection]
			.filter(([id]) => (collectionSizes.get(id) ?? 0) >= 2)
			.map(([id, date]) => ({
				url: `${SITE_URL}${collectionHref(Number(id))}`,
				lastModified: date,
			})),
		...mediaEntries,
	];
}
