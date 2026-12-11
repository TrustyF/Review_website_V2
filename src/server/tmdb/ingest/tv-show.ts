import { EnrichmentStatus, MediaStatus, MediaType } from "@prisma/client";
import { TmdbTvResponse } from "@/server/tmdb/schema";
import { db } from "@/server/db/client";
import { resolveCountry } from "@/server/resolvers/entity-resolver";
import { syncTvShowCreditsAndGenres } from "@/server/tmdb/ingest/tv-show-credits";
import { syncTmdbKeywords } from "@/server/tmdb/ingest/sync-keywords";
import {
	fetchTmdbFrenchTranslation,
	fetchTmdbImages,
	pickBestBackdrop,
} from "@/server/tmdb/client";
import { pickTrailers } from "@/server/tmdb/pick-trailer";

// Anything unrecognized (including missing) falls back to RELEASED rather than guessed at.
const TV_STATUS_MAP: Record<string, MediaStatus> = {
	Planned: MediaStatus.ANNOUNCED,
	Pilot: MediaStatus.ANNOUNCED,
	"In Production": MediaStatus.UPCOMING,
	"Returning Series": MediaStatus.ONGOING,
	Ended: MediaStatus.COMPLETED,
	Canceled: MediaStatus.COMPLETED,
};

function resolveTvStatus(data: TmdbTvResponse): MediaStatus {
	return TV_STATUS_MAP[data.status] ?? MediaStatus.RELEASED;
}

export async function addTvShowFromTmdb(data: TmdbTvResponse) {
	const externalId = String(data.id);

	return db.$transaction(async (tx) => {
		const existing = await tx.media.findFirst({
			where: { externalId, type: MediaType.TVSHOW },
		});
		if (existing) return existing;

		const country = data.origin_country?.[0]
			? await resolveCountry(tx, data.origin_country[0])
			: null;

		const images = await fetchTmdbImages(externalId, MediaType.TVSHOW);
		const bannerPath = pickBestBackdrop(images.backdrops) ?? data.backdrop_path;
		const french = await fetchTmdbFrenchTranslation(
			externalId,
			MediaType.TVSHOW,
		);

		const media = await tx.media.create({
			data: {
				title: data.name,
				titleFr: french.title,
				type: MediaType.TVSHOW,
				isAdult: data.adult,
				overview: data.overview,
				overviewFr: french.overview,
				externalId,
				releaseDate: data.first_air_date ? new Date(data.first_air_date) : null,
				status: resolveTvStatus(data),
				publicRating: data.vote_average,
				posterPath: data.poster_path,
				bannerPath,
				countryId: country?.id ?? null,
				sourceUrl: `https://www.themoviedb.org/tv/${externalId}`,
				...pickTrailers(data.videos?.results),
				lastEnrichedAt: new Date(),
				enrichmentStatus: EnrichmentStatus.DONE,
				tvShow: {
					create: {
						episodeCount: data.number_of_episodes,
						seasonCount: data.number_of_seasons,
						network: data.networks[0]?.name ?? null,
						popularity: data.popularity,
						originalLanguage: data.original_language,
					},
				},
			},
		});

		await syncTvShowCreditsAndGenres(tx, media.id, data);
		await syncTmdbKeywords(tx, media.id, data.keywords?.results ?? []);

		return media;
	});
}

export async function updateTvShowFromTmdb(data: TmdbTvResponse) {
	const externalId = String(data.id);

	return db.$transaction(async (tx) => {
		const existing = await tx.media.findFirst({
			where: { externalId, type: MediaType.TVSHOW },
			include: { tvShow: true },
		});
		if (!existing)
			throw new Error(
				`updateTvShowFromTmdb: no tv show found for externalId ${externalId}`,
			);

		const country = data.origin_country?.[0]
			? await resolveCountry(tx, data.origin_country[0])
			: null;

		// Only hits the images endpoint when a banner is still missing, since bulk re-enrichment runs over every row.
		const bannerPath =
			existing.bannerPath ??
			pickBestBackdrop(
				(await fetchTmdbImages(externalId, MediaType.TVSHOW)).backdrops,
			) ??
			data.backdrop_path;
		// Same fill-once-if-still-empty treatment as title/overview below.
		const french =
			existing.titleFr && existing.overviewFr
				? null
				: await fetchTmdbFrenchTranslation(externalId, MediaType.TVSHOW);

		const trailers = pickTrailers(data.videos?.results);

		// Re-enrichment only fills in still-empty fields; publicRating/popularity/status genuinely
		// change over time at the source, so those always refresh.
		await tx.media.update({
			where: { id: existing.id },
			data: {
				title: existing.title ?? data.name,
				titleFr: existing.titleFr ?? french?.title ?? null,
				// TMDB's adult flag can turn this on but never off, so a manual correction always wins.
				isAdult: existing.isAdult || data.adult,
				overview: existing.overview ?? data.overview,
				overviewFr: existing.overviewFr ?? french?.overview ?? null,
				status: resolveTvStatus(data),
				releaseDate:
					existing.releaseDate ??
					(data.first_air_date ? new Date(data.first_air_date) : null),
				// A source with no votes (0/null) doesn't wipe a hand-set rating.
				publicRating: data.vote_average || existing.publicRating,
				posterPath: existing.posterPath ?? data.poster_path,
				bannerPath,
				countryId: existing.countryId ?? country?.id ?? null,
				sourceUrl: `https://www.themoviedb.org/tv/${externalId}`,
				trailerKey: existing.trailerKey ?? trailers.trailerKey,
				trailerKeyFr: existing.trailerKeyFr ?? trailers.trailerKeyFr,
				lastEnrichedAt: new Date(),
				enrichmentStatus: EnrichmentStatus.DONE,
				tvShow: {
					update: {
						episodeCount:
							existing.tvShow?.episodeCount ?? data.number_of_episodes,
						seasonCount: existing.tvShow?.seasonCount ?? data.number_of_seasons,
						network: existing.tvShow?.network ?? data.networks[0]?.name ?? null,
						// Refreshed every re-enrich, not just filled in once (see media.prisma).
						popularity: data.popularity,
						originalLanguage:
							existing.tvShow?.originalLanguage ?? data.original_language,
					},
				},
			},
		});

		await syncTvShowCreditsAndGenres(tx, existing.id, data);
		await syncTmdbKeywords(tx, existing.id, data.keywords?.results ?? []);

		return existing;
	});
}
