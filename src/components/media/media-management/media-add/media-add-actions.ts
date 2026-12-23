"use server";
import { MediaType } from "@prisma/client";
import {
	fetchTmdbById,
	fetchTmdbByName,
	fetchTvShowById,
	fetchTvShowByName,
} from "@/server/tmdb/client";
import { addMovieFromTmdb } from "@/server/tmdb/ingest/movie";
import { addTvShowFromTmdb } from "@/server/tmdb/ingest/tv-show";
import {
	fetchMangaDexById,
	fetchMangaDexStatistics,
	searchMangaDex,
} from "@/server/mangadex/client";
import { addMangaFromMangaDex } from "@/server/mangadex/ingest/manga";
import { pickEnglishTitle } from "@/server/mangadex/localized";
import { fetchIgdbGameById, searchIgdbGames } from "@/server/igdb/client";
import { addGameFromIgdb } from "@/server/igdb/ingest/game";
import { fetchComicVineById, searchComicVine } from "@/server/comicvine/client";
import { addComicFromComicVine } from "@/server/comicvine/ingest/comic";
import {
	fetchGoogleBooksById,
	searchGoogleBooks,
} from "@/server/google-books/client";
import {
	addBookFromGoogleBooks,
	upgradeToHttps,
} from "@/server/google-books/ingest/book";
import { buildProxiedImageUrl } from "@/server/resolvers/image-proxy";
import { posterUrlFor } from "@/server/resolvers/poster-resolver";
import {
	AddableType,
	MediaSearchPage,
	MediaSearchResult,
} from "@/components/media/media-management/media-add/addable-types";
import { invalidateSearchIndex } from "@/server/lib/search-index-version";
import { SEARCH_PAGE_SIZE } from "@/server/lib/search-page-size";
import { requireAdmin } from "@/lib/auth/require-admin";
import { db } from "@/server/db/client";
import { revalidateMediaPaths } from "@/server/cache/revalidate-media";

function yearOf(dateString: string | null): number | null {
	if (!dateString) return null;
	const year = new Date(dateString).getFullYear();
	return Number.isFinite(year) ? year : null;
}

// Google Books' publishedDate is often a bare year ("1997"); new Date("1997").getFullYear()
// misparses that (off by one in UTC-negative timezones), so the year is read off the string directly.
function bookYearOf(publishedDate: string | null | undefined): number | null {
	const match = publishedDate?.match(/^\d{4}/);
	return match ? Number(match[0]) : null;
}

type ProviderResult = Omit<MediaSearchResult, "library">;

// Shorts are stored as MOVIE, so a movie search also finds titles marked as shorts.
const LIBRARY_TYPES: Record<AddableType, MediaType[]> = {
	[MediaType.MOVIE]: [MediaType.MOVIE],
	[MediaType.TVSHOW]: [MediaType.TVSHOW],
	[MediaType.MANGA]: [MediaType.MANGA],
	[MediaType.COMIC]: [MediaType.COMIC],
	[MediaType.GAME]: [MediaType.GAME],
	[MediaType.BOOK]: [MediaType.BOOK],
};

export async function searchMediaSources(
	type: AddableType,
	query: string,
	page: number,
): Promise<MediaSearchPage> {
	await requireAdmin();
	if (!query.trim()) return { results: [], hasMore: false };

	const results = await searchProvider(type, query, page);
	const existing = await db.media.findMany({
		where: {
			externalId: { in: results.map((r) => r.externalId) },
			type: { in: LIBRARY_TYPES[type] },
		},
		select: {
			id: true,
			externalId: true,
			isDeleted: true,
			review: { select: { rating: true } },
		},
	});
	const byExternalId = new Map(existing.map((m) => [m.externalId, m]));
	const withLibrary = results.map((r) => {
		const media = byExternalId.get(r.externalId);
		return {
			...r,
			library: media
				? {
						mediaId: media.id,
						rating: media.review?.rating ?? null,
						isDeleted: media.isDeleted,
					}
				: null,
		};
	});
	// A full page means there may be another; providers don't share a usable total.
	return {
		results: withLibrary,
		hasMore: results.length >= SEARCH_PAGE_SIZE,
	};
}

async function searchProvider(
	type: AddableType,
	query: string,
	page: number,
): Promise<ProviderResult[]> {
	switch (type) {
		case MediaType.MOVIE: {
			const results = await fetchTmdbByName(query, MediaType.MOVIE, page);
			return results.map((r) => ({
				externalId: String(r.id),
				title: r.title,
				year: yearOf(r.release_date),
				posterSrc: r.poster_path
					? buildProxiedImageUrl(
							posterUrlFor(
								MediaType.MOVIE,
								String(r.id),
								r.poster_path,
								"full",
							),
						)
					: null,
			}));
		}
		case MediaType.TVSHOW: {
			const results = await fetchTvShowByName(query, page);
			return results.map((r) => ({
				externalId: String(r.id),
				title: r.name,
				year: yearOf(r.first_air_date),
				posterSrc: r.poster_path
					? buildProxiedImageUrl(
							posterUrlFor(
								MediaType.TVSHOW,
								String(r.id),
								r.poster_path,
								"full",
							),
						)
					: null,
			}));
		}
		case MediaType.MANGA: {
			const results = await searchMangaDex(query, page);
			return results.map((r) => {
				const fileName = r.relationships.find((rel) => rel.type === "cover_art")
					?.attributes?.fileName;
				return {
					externalId: r.id,
					title:
						pickEnglishTitle(r.attributes.title, r.attributes.altTitles) ??
						"Untitled",
					year: r.attributes.year,
					posterSrc: fileName
						? buildProxiedImageUrl(
								posterUrlFor(MediaType.MANGA, r.id, fileName, "full"),
							)
						: null,
				};
			});
		}
		case MediaType.GAME: {
			const results = await searchIgdbGames(query, page);
			return results.map((r) => ({
				externalId: String(r.id),
				title: r.name,
				year: r.first_release_date
					? new Date(r.first_release_date * 1000).getFullYear()
					: null,
				posterSrc: r.cover?.image_id
					? buildProxiedImageUrl(
							posterUrlFor(
								MediaType.GAME,
								String(r.id),
								r.cover.image_id,
								"full",
							),
						)
					: null,
			}));
		}
		case MediaType.COMIC: {
			const results = await searchComicVine(query, page);
			return results.map((r) => ({
				externalId: String(r.id),
				title: r.name,
				year: r.start_year ? Number(r.start_year) : null,
				posterSrc:
					r.image?.medium_url || r.image?.small_url
						? buildProxiedImageUrl((r.image?.medium_url ?? r.image?.small_url)!)
						: null,
			}));
		}
		case MediaType.BOOK: {
			const results = await searchGoogleBooks(query, page);
			return results.map((r) => ({
				externalId: r.id,
				title: r.volumeInfo.title,
				year: bookYearOf(r.volumeInfo.publishedDate),
				posterSrc: r.volumeInfo.imageLinks?.thumbnail
					? buildProxiedImageUrl(
							upgradeToHttps(r.volumeInfo.imageLinks.thumbnail),
						)
					: null,
			}));
		}
	}
}

export async function addMediaToLibrary(
	type: AddableType,
	externalId: string,
): Promise<number> {
	await requireAdmin();
	let mediaId: number;

	switch (type) {
		case MediaType.MOVIE: {
			const data = await fetchTmdbById(externalId, MediaType.MOVIE);
			mediaId = (await addMovieFromTmdb(data)).id;
			break;
		}
		case MediaType.TVSHOW: {
			const data = await fetchTvShowById(externalId);
			mediaId = (await addTvShowFromTmdb(data)).id;
			break;
		}
		case MediaType.MANGA: {
			const [data, statistics] = await Promise.all([
				fetchMangaDexById(externalId),
				fetchMangaDexStatistics(externalId),
			]);
			mediaId = (await addMangaFromMangaDex(data, statistics)).id;
			break;
		}
		case MediaType.GAME: {
			const data = await fetchIgdbGameById(externalId);
			mediaId = (await addGameFromIgdb(data)).id;
			break;
		}
		case MediaType.COMIC: {
			const data = await fetchComicVineById(externalId);
			mediaId = (await addComicFromComicVine(data)).id;
			break;
		}
		case MediaType.BOOK: {
			const data = await fetchGoogleBooksById(externalId);
			mediaId = (await addBookFromGoogleBooks(data)).id;
			break;
		}
	}

	invalidateSearchIndex();
	revalidateMediaPaths(mediaId, type);
	return mediaId;
}
