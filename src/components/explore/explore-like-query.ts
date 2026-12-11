import { unstable_cache } from "next/cache";
import { MediaType } from "@prisma/client";
import type { Locale } from "@/lib/i18n/get-locale";
import { posterUrlFor } from "@/server/resolvers/asset-paths";
import { buildProxiedImageUrl } from "@/server/resolvers/image-proxy";
import { db } from "@/server/db/client";
import {
	rankSimilar,
	type ScoredId,
	SIMILAR_COUNT,
} from "@/server/similar/rank-similar";
import { tmdbMovieSource } from "@/server/similar/tmdb-source";
import {
	fetchTmdbByName,
	fetchTmdbMovieTraits,
	pickFrenchTranslation,
} from "@/server/tmdb/client";
import type {
	LikedMovie,
	LikedTrait,
	LikedTraitKind,
	MovieSuggestion,
} from "./explore-like";

// Two rows of three posters in the menu.
const SUGGESTION_LIMIT = 6;
const MAX_QUERY_LENGTH = 200;

// Searches all of TMDB, not just the catalog.
export async function searchMovieSuggestions(
	query: string,
	locale: Locale,
): Promise<MovieSuggestion[]> {
	const trimmed = query.trim().slice(0, MAX_QUERY_LENGTH);
	if (!trimmed) return [];
	const results = await fetchTmdbByName(trimmed, MediaType.MOVIE, 1, {
		includeAdult: false,
		language: locale === "fr" ? "fr-FR" : "en-US",
	});
	return results.slice(0, SUGGESTION_LIMIT).map((r) => ({
		id: r.id,
		title: r.title,
		year: Number(r.release_date?.slice(0, 4)) || null,
		posterSrc: r.poster_path
			? buildProxiedImageUrl(
					posterUrlFor(MediaType.MOVIE, String(r.id), r.poster_path, "thumb"),
				)
			: null,
	}));
}

const MAX_TRAITS = 6;
// Traits earning less than this share of the strongest one's points are left out.
const MIN_TRAIT_SHARE = 0.15;

// Language and country are kept as codes here and named per locale on the way out.
type RawTrait = LikedTrait;

// The source's traits that earned the most points across the first suggestions shown, each with every result sharing it.
async function topTraits(
	ranked: ScoredId[],
	language: string | null,
	countryCode: string | undefined,
): Promise<RawTrait[]> {
	const points = new Map<string, number>();
	for (const { matched } of ranked.slice(0, SIMILAR_COUNT))
		for (const [key, p] of Object.entries(matched ?? {}))
			points.set(key, (points.get(key) ?? 0) + p);
	const sorted = [...points].sort((a, b) => b[1] - a[1]);
	const floor = (sorted[0]?.[1] ?? 0) * MIN_TRAIT_SHARE;
	const keys = sorted
		.filter(([, p]) => p >= floor)
		.slice(0, MAX_TRAITS)
		.map(([key]) => key);

	const idsOf = (prefix: string) =>
		keys.filter((k) => k.startsWith(prefix)).map((k) => Number(k.slice(1)));
	const [genres, keywords, people, companies] = await Promise.all([
		db.genre.findMany({ where: { id: { in: idsOf("g") } } }),
		db.keyword.findMany({ where: { id: { in: idsOf("k") } } }),
		db.person.findMany({ where: { id: { in: idsOf("p") } } }),
		db.company.findMany({ where: { id: { in: idsOf("c") } } }),
	]);
	const names = new Map<string, readonly [LikedTraitKind, string]>([
		...genres.map((g) => [`g${g.id}`, ["genre", g.name]] as const),
		...keywords.map((k) => [`k${k.id}`, ["keyword", k.name]] as const),
		...people.map((p) => [`p${p.id}`, ["person", p.name]] as const),
		...companies.map((c) => [`c${c.id}`, ["studio", c.name]] as const),
	]);
	if (language) names.set("language", ["language", language]);
	if (countryCode) names.set("country", ["country", countryCode]);
	return keys.flatMap((key) => {
		const named = names.get(key);
		if (!named) return [];
		const [kind, label] = named;
		const mediaIds = ranked.flatMap((r) => (r.matched?.[key] ? r.id : []));
		return { key, kind, label, mediaIds };
	});
}

// Names a language or country code in the visitor's language, and capitalises every label.
function localizeTrait(trait: RawTrait, locale: Locale): LikedTrait {
	let label = trait.label;
	if (trait.kind === "language" || trait.kind === "country") {
		const type = trait.kind === "language" ? "language" : "region";
		label = new Intl.DisplayNames([locale], { type }).of(label) ?? label;
	}
	return {
		...trait,
		label: label.charAt(0).toLocaleUpperCase(locale) + label.slice(1),
	};
}

const getLikedRanking = unstable_cache(
	async (tmdbId: number) => {
		const movie = await fetchTmdbMovieTraits(tmdbId);
		if (!movie) return null;
		// Unlimited, for "See all".
		const ranked = await rankSimilar(await tmdbMovieSource(movie), {
			limit: Infinity,
			explain: true,
		});
		return {
			title: movie.title,
			titleFr: pickFrenchTranslation(movie.translations)?.data.title || null,
			traits: await topTraits(
				ranked,
				movie.original_language,
				movie.origin_country?.[0]?.toUpperCase(),
			),
			ranked: ranked.map(({ id, score }) => ({ id, score })),
		};
	},
	["explore-like-v7"],
	{ revalidate: 3600 },
);

// null when TMDB has no such movie.
export async function loadLikedMovie(
	tmdbId: number,
	locale: Locale,
): Promise<LikedMovie | null> {
	const ranking = await getLikedRanking(tmdbId);
	if (!ranking) return null;
	const { title, titleFr, traits, ranked } = ranking;
	return {
		id: tmdbId,
		title: locale === "fr" ? (titleFr ?? title) : title,
		rankedIds: ranked.map((r) => r.id),
		traits: traits.map((t) => localizeTrait(t, locale)),
		...(process.env.NODE_ENV === "development" && {
			scores: Object.fromEntries(ranked.map((r) => [r.id, r.score])),
		}),
	};
}
