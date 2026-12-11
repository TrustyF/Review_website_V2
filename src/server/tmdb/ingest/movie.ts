import { EnrichmentStatus, MediaStatus, MediaType } from "@prisma/client";
import { TmdbMovieResponse } from "@/server/tmdb/schema";
import { db } from "@/server/db/client";
import { resolveCountry } from "@/server/resolvers/entity-resolver";
import { syncMovieCreditsAndGenres } from "@/server/tmdb/ingest/movie-credits";
import { resolveMovieCollection } from "@/server/tmdb/ingest/movie-collection";
import { deleteEmptyCollections } from "@/server/collections/delete-empty-collections";
import { syncTmdbKeywords } from "@/server/tmdb/ingest/sync-keywords";
import { detectMovieFormat } from "@/server/tmdb/ingest/movie-format";
import {
	fetchTmdbFrenchTranslation,
	fetchTmdbImages,
	pickBestBackdrop,
} from "@/server/tmdb/client";
import { pickTrailers } from "@/server/tmdb/pick-trailer";

// Anything unrecognized (including missing) falls back to RELEASED rather than guessed at.
const MOVIE_STATUS_MAP: Record<string, MediaStatus> = {
	Rumored: MediaStatus.ANNOUNCED,
	Planned: MediaStatus.ANNOUNCED,
	"In Production": MediaStatus.UPCOMING,
	"Post Production": MediaStatus.UPCOMING,
	Released: MediaStatus.RELEASED,
};

function resolveMovieStatus(data: TmdbMovieResponse): MediaStatus {
	return MOVIE_STATUS_MAP[data.status] ?? MediaStatus.RELEASED;
}

export async function addMovieFromTmdb(data: TmdbMovieResponse) {
	const externalId = String(data.id);

	return db.$transaction(async (tx) => {
		const existing = await tx.media.findFirst({
			where: { externalId, type: MediaType.MOVIE },
		});
		if (existing) return existing;

		const country = data.origin_country?.[0]
			? await resolveCountry(tx, data.origin_country[0])
			: null;

		const images = await fetchTmdbImages(externalId, MediaType.MOVIE);
		const bannerPath = pickBestBackdrop(images.backdrops) ?? data.backdrop_path;
		const french = await fetchTmdbFrenchTranslation(
			externalId,
			MediaType.MOVIE,
		);
		const collectionId = await resolveMovieCollection(tx, data);

		const media = await tx.media.create({
			data: {
				title: data.title,
				titleFr: french.title,
				type: MediaType.MOVIE,
				isAdult: data.adult,
				overview: data.overview,
				overviewFr: french.overview,
				externalId,
				releaseDate: data.release_date ? new Date(data.release_date) : null,
				status: resolveMovieStatus(data),
				collectionId,
				publicRating: data.vote_average,
				posterPath: data.poster_path,
				bannerPath,
				countryId: country?.id ?? null,
				sourceUrl: `https://www.themoviedb.org/movie/${externalId}`,
				...pickTrailers(data.videos?.results),
				lastEnrichedAt: new Date(),
				enrichmentStatus: EnrichmentStatus.DONE,
				movie: {
					create: {
						runtime: data.runtime,
						budget: data.budget,
						revenue: data.revenue,
						tagline: data.tagline,
						taglineFr: french.tagline,
						imdbID: data.imdb_id,
						originalLanguage: data.original_language,
						popularity: data.popularity,
						voteCount: data.vote_count ?? null,
						format: detectMovieFormat(data),
					},
				},
			},
		});

		await syncMovieCreditsAndGenres(tx, media.id, data);
		await syncTmdbKeywords(tx, media.id, data.keywords?.keywords ?? []);

		return media;
	});
}

export async function updateMovieFromTmdb(data: TmdbMovieResponse) {
	const externalId = String(data.id);

	return db.$transaction(async (tx) => {
		const existing = await tx.media.findFirst({
			where: { externalId, type: MediaType.MOVIE },
			include: { movie: true },
		});
		if (!existing)
			throw new Error(
				`updateMovieFromTmdb: no movie found for externalId ${externalId}`,
			);

		const country = data.origin_country?.[0]
			? await resolveCountry(tx, data.origin_country[0])
			: null;

		// Only hits the images endpoint when a banner is still missing, since bulk re-enrichment runs over every row.
		const bannerPath =
			existing.bannerPath ??
			pickBestBackdrop(
				(await fetchTmdbImages(externalId, MediaType.MOVIE)).backdrops,
			) ??
			data.backdrop_path;
		// Same fill-once-if-still-empty treatment as title/overview below.
		const french =
			existing.titleFr && existing.overviewFr && existing.movie?.taglineFr
				? null
				: await fetchTmdbFrenchTranslation(externalId, MediaType.MOVIE);
		// A collection set or cleared by hand in the editor is left alone.
		const collectionId = existing.collectionPinned
			? existing.collectionId
			: await resolveMovieCollection(tx, data);

		const trailers = pickTrailers(data.videos?.results);

		// Re-enrichment only fills in still-empty fields; budget/revenue/publicRating/popularity/status
		// genuinely change over time at the source, so those always refresh.
		await tx.media.update({
			where: { id: existing.id },
			data: {
				title: existing.title ?? data.title,
				titleFr: existing.titleFr ?? french?.title ?? null,
				// TMDB's adult flag can turn this on but never off — it's unreliable in practice (only
				// true for hardcore listings), so a manual correction in the editor always wins.
				isAdult: existing.isAdult || data.adult,
				overview: existing.overview ?? data.overview,
				overviewFr: existing.overviewFr ?? french?.overview ?? null,
				status: resolveMovieStatus(data),
				releaseDate:
					existing.releaseDate ??
					(data.release_date ? new Date(data.release_date) : null),
				// A source with no votes (0/null) doesn't wipe a hand-set rating.
				publicRating: data.vote_average || existing.publicRating,
				posterPath: existing.posterPath ?? data.poster_path,
				bannerPath,
				countryId: existing.countryId ?? country?.id ?? null,
				sourceUrl: `https://www.themoviedb.org/movie/${externalId}`,
				trailerKey: existing.trailerKey ?? trailers.trailerKey,
				trailerKeyFr: existing.trailerKeyFr ?? trailers.trailerKeyFr,
				collectionId,
				lastEnrichedAt: new Date(),
				enrichmentStatus: EnrichmentStatus.DONE,
				movie: {
					update: {
						runtime: existing.movie?.runtime ?? data.runtime,
						budget: data.budget,
						revenue: data.revenue,
						tagline: existing.movie?.tagline ?? data.tagline,
						taglineFr: existing.movie?.taglineFr ?? french?.tagline ?? null,
						imdbID: existing.movie?.imdbID ?? data.imdb_id,
						originalLanguage:
							existing.movie?.originalLanguage ?? data.original_language,
						// Refreshed every re-enrich, not just filled in once (see media.prisma).
						popularity: data.popularity,
						voteCount: data.vote_count ?? null,
						// Fill-once, so an editor correction survives re-enrichment.
						format: existing.movie?.format ?? detectMovieFormat(data),
					},
				},
			},
		});

		await syncMovieCreditsAndGenres(tx, existing.id, data);
		await syncTmdbKeywords(tx, existing.id, data.keywords?.keywords ?? []);
		// TMDB can move a movie to another collection, leaving the old one empty.
		if (existing.collectionId !== collectionId)
			await deleteEmptyCollections([existing.collectionId], tx);

		return existing;
	});
}
