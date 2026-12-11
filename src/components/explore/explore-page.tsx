import { ExploreSentence } from "./explore-sentence";
import { loadExploreMovies } from "./explore-query";
import {
	type ExploreChoice,
	matchesChoice,
	samplePicks,
} from "./explore-moods";
import styles from "./explore-page.module.sass";

// First picks are drawn here, so the page arrives with suggestions already in place.
export async function ExplorePage({ choice }: { choice: ExploreChoice }) {
	const movies = await loadExploreMovies();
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
			/>
		</div>
	);
}
