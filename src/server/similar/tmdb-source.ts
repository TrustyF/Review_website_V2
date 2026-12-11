import { MediaType, Source } from "@prisma/client";
import { db } from "@/server/db/client";
import type { TmdbMovieTraits } from "@/server/tmdb/schema";
import {
	ROLE_WEIGHTS,
	type SimilarSource,
	TOP_BILLED,
} from "@/server/similar/rank-similar";

// Maps a TMDB movie onto catalog ids without saving it; anything the catalog has never seen can't be shared, so it's dropped.
export async function tmdbMovieSource(
	movie: TmdbMovieTraits,
): Promise<SimilarSource> {
	const people = [
		...movie.credits.cast
			.filter((c) => c.order < TOP_BILLED)
			.map((c) => ({ externalId: String(c.id), role: "Actor" })),
		...movie.credits.crew
			.filter((c) => c.job in ROLE_WEIGHTS)
			.map((c) => ({ externalId: String(c.id), role: c.job })),
	];
	const countryCode = movie.origin_country?.[0]?.toUpperCase();

	const [known, genres, keywords, persons, companies, country, collection] =
		await Promise.all([
			db.media.findFirst({
				where: {
					externalId: String(movie.id),
					type: { in: [MediaType.MOVIE, MediaType.SHORT] },
				},
				select: { id: true, review: { select: { difficulty: true } } },
			}),
			db.genre.findMany({
				where: {
					origin: MediaType.MOVIE,
					name: { in: movie.genres.map((g) => g.name) },
				},
				select: { id: true },
			}),
			db.keyword.findMany({
				where: {
					externalId: { in: movie.keywords.keywords.map((k) => String(k.id)) },
				},
				select: { id: true },
			}),
			db.person.findMany({
				where: {
					source: Source.TMDB,
					externalId: { in: people.map((p) => p.externalId) },
				},
				select: { id: true, externalId: true },
			}),
			db.company.findMany({
				where: {
					source: Source.TMDB,
					externalId: {
						in: movie.production_companies.map((c) => String(c.id)),
					},
				},
				select: { id: true },
			}),
			countryCode
				? db.country.findUnique({
						where: { countryCode2: countryCode },
						select: { id: true },
					})
				: null,
			movie.belongs_to_collection
				? db.collection.findUnique({
						where: { externalId: String(movie.belongs_to_collection.id) },
						select: { id: true },
					})
				: null,
		]);

	const personIds = new Map(persons.map((p) => [p.externalId, p.id]));
	return {
		mediaId: known?.id ?? null,
		type: MediaType.MOVIE,
		isAdult: false,
		difficulty: known?.review ? (known.review.difficulty ?? 0) : null,
		countryId: country?.id ?? null,
		releaseDate: movie.release_date ? new Date(movie.release_date) : null,
		language: movie.original_language,
		collectionId: collection?.id ?? null,
		genreIds: genres.map((g) => g.id),
		keywordIds: keywords.map((k) => k.id),
		credits: [
			...people.flatMap((p) => {
				const personId = personIds.get(p.externalId);
				return personId != null
					? [{ personId, companyId: null, role: { name: p.role } }]
					: [];
			}),
			...companies.map((c) => ({
				personId: null,
				companyId: c.id,
				role: { name: "Studio" },
			})),
		],
	};
}
