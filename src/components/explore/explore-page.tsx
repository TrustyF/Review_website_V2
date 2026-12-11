import { ExploreSentence } from "./explore-sentence";
import { headers } from "next/headers";
import { getLocale } from "@/lib/i18n/get-locale";
import { allowVisitorRequest } from "@/server/lib/visitor-rate-limit";
import type { LikedMovie } from "./explore-like";
import { loadLikedMovie } from "./explore-like-query";
import { loadExploreMovies } from "./explore-query";
import {
	type ExploreChoice,
	matchesChoice,
	samplePicks,
} from "./explore-moods";
import styles from "./explore-page.module.sass";

// A shared ?like= link. Falls back to the normal picks if TMDB can't answer.
async function initialLikedMovie(
	id: number | null,
): Promise<LikedMovie | null> {
	if (id === null || !allowVisitorRequest(await headers())) return null;
	const locale = await getLocale();
	return loadLikedMovie(id, locale).catch((err) => {
		console.error(`Explore suggestions failed for TMDB movie ${id}`, err);
		return null;
	});
}

// First picks are drawn here, so the page arrives with suggestions already in place.
export async function ExplorePage({
	choice,
	likedId,
}: {
	choice: ExploreChoice;
	likedId: number | null;
}) {
	const [movies, initialLiked] = await Promise.all([
		loadExploreMovies(),
		initialLikedMovie(likedId),
	]);
	const initialPicks = samplePicks(
		movies.filter((m) => matchesChoice(m, choice)),
		new Set(),
		Math.random,
	).map((m) => m.media.id);

	return (
		<div className={styles.wrapper}>
			<ExploreSentence
				movies={movies}
				initialChoice={choice}
				initialPicks={initialPicks}
				initialLiked={initialLiked}
			/>
		</div>
	);
}
