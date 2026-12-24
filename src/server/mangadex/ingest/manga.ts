import {
	EnrichmentStatus,
	MediaStatus,
	MediaType,
	Prisma,
} from "@prisma/client";
import {
	MangaDexManga,
	MangaDexMangaResponse,
	MangaDexStatisticsEntry,
} from "@/server/mangadex/schema";
import { db } from "@/server/db/client";
import { resolveCountry } from "@/server/resolvers/entity-resolver";
import { syncMangaCreditsAndGenres } from "@/server/mangadex/ingest/manga-credits";
import {
	pickEnglishTitle,
	pickFrenchTitle,
	pickLocalized,
	pickNativeTitle,
} from "@/server/mangadex/localized";
import { cleanMarkdownOverview } from "@/server/lib/clean-overview";

type t_client = Prisma.TransactionClient;

// MangaDex only exposes original language, not country, so this is a best-effort guess from it.
const LANGUAGE_TO_COUNTRY: Record<string, string> = {
	ja: "JP",
	ko: "KR",
	zh: "CN",
	"zh-hk": "HK",
	en: "US",
};

const STATUS_MAP: Record<string, MediaStatus> = {
	ongoing: MediaStatus.ONGOING,
	hiatus: MediaStatus.ONGOING,
	completed: MediaStatus.COMPLETED,
	cancelled: MediaStatus.COMPLETED,
};

// The two most explicit tiers of MangaDex's four-tier content rating map to isAdult.
const ADULT_CONTENT_RATINGS = new Set(["erotica", "pornographic"]);

function extractCoverFileName(manga: MangaDexManga): string | null {
	const cover = manga.relationships.find((r) => r.type === "cover_art");
	return cover?.attributes?.fileName ?? null;
}

// MangaDex represents "unknown" as an empty string, and counts aren't always whole numbers ("10.5").
function parseCount(value: string | null): number | null {
	if (!value) return null;
	const n = Math.floor(Number(value));
	return Number.isFinite(n) ? n : null;
}

// Fields other than status/publicRating only fill in if existing has no value, preserving prior ingests/hand edits.
async function buildMediaFields(
	tx: t_client,
	manga: MangaDexManga,
	statistics: MangaDexStatisticsEntry | null,
	existing?: {
		title: string;
		titleFr: string | null;
		alternateTitle: string | null;
		overview: string | null;
		overviewFr: string | null;
		releaseDate: Date | null;
		posterPath: string | null;
		publicRating: number | null;
		countryId: number | null;
		isAdult: boolean;
	} | null,
) {
	const country = manga.attributes.originalLanguage
		? LANGUAGE_TO_COUNTRY[manga.attributes.originalLanguage]
		: null;

	const title =
		pickEnglishTitle(manga.attributes.title, manga.attributes.altTitles) ??
		"Untitled";

	const overview = pickLocalized(manga.attributes.description);
	const overviewFr = manga.attributes.description.fr;

	return {
		title: existing?.title ?? title,
		titleFr:
			existing?.titleFr ??
			pickFrenchTitle(manga.attributes.title, manga.attributes.altTitles),
		alternateTitle:
			existing?.alternateTitle ??
			pickNativeTitle(
				manga.attributes.title,
				manga.attributes.altTitles,
				title,
			),
		overview:
			existing?.overview ?? (overview ? cleanMarkdownOverview(overview) : null),
		overviewFr:
			existing?.overviewFr ??
			(overviewFr ? cleanMarkdownOverview(overviewFr) : null),
		releaseDate:
			existing?.releaseDate ??
			(manga.attributes.year ? new Date(manga.attributes.year, 0, 1) : null),
		status: STATUS_MAP[manga.attributes.status] ?? MediaStatus.RELEASED,
		// Source rating can turn this on but never off, so a manual correction always wins.
		isAdult:
			(existing?.isAdult ?? false) ||
			ADULT_CONTENT_RATINGS.has(manga.attributes.contentRating ?? ""),
		publicRating: statistics?.rating.bayesian ?? existing?.publicRating ?? null,
		posterPath: existing?.posterPath ?? extractCoverFileName(manga),
		countryId:
			existing?.countryId ??
			(country ? (await resolveCountry(tx, country)).id : null),
		sourceUrl: `https://mangadex.org/title/${manga.id}`,
	};
}

export async function addMangaFromMangaDex(
	response: MangaDexMangaResponse,
	statistics: MangaDexStatisticsEntry | null,
) {
	const manga = response.data;
	const externalId = manga.id;

	return db.$transaction(async (tx) => {
		const existing = await tx.media.findFirst({
			where: { externalId, type: MediaType.MANGA },
		});
		if (existing) return existing;

		const media = await tx.media.create({
			data: {
				...(await buildMediaFields(tx, manga, statistics)),
				type: MediaType.MANGA,
				externalId,
				lastEnrichedAt: new Date(),
				enrichmentStatus: EnrichmentStatus.DONE,
				manga: {
					create: {
						volumeCount: parseCount(manga.attributes.lastVolume),
						chapterCount: parseCount(manga.attributes.lastChapter),
					},
				},
			},
		});

		await syncMangaCreditsAndGenres(tx, media.id, manga);

		return media;
	});
}

export async function updateMangaFromMangaDex(
	response: MangaDexMangaResponse,
	statistics: MangaDexStatisticsEntry | null,
) {
	const manga = response.data;
	const externalId = manga.id;

	return db.$transaction(async (tx) => {
		const existing = await tx.media.findFirst({
			where: { externalId, type: MediaType.MANGA },
			include: { manga: true },
		});
		if (!existing)
			throw new Error(
				`updateMangaFromMangaDex: no manga found for externalId ${externalId}`,
			);

		await tx.media.update({
			where: { id: existing.id },
			data: {
				...(await buildMediaFields(tx, manga, statistics, existing)),
				lastEnrichedAt: new Date(),
				enrichmentStatus: EnrichmentStatus.DONE,
				manga: {
					update: {
						volumeCount:
							existing.manga?.volumeCount ??
							parseCount(manga.attributes.lastVolume),
						chapterCount:
							existing.manga?.chapterCount ??
							parseCount(manga.attributes.lastChapter),
					},
				},
			},
		});

		await syncMangaCreditsAndGenres(tx, existing.id, manga);

		return existing;
	});
}
