import { getDictionary } from "@/lib/i18n/get-dictionary";
import { ExplorePicker } from "./explore-picker";
import { loadExploreMovies } from "./explore-query";
import {
	type ExploreChoice,
	matchesChoice,
	samplePicks,
} from "./explore-moods";
import styles from "./explore-page.module.sass";

// First picks are drawn here, so the page arrives with suggestions already in place.
export async function ExplorePage({ choice }: { choice: ExploreChoice }) {
	const [dict, movies] = await Promise.all([
		getDictionary(),
		loadExploreMovies(),
	]);
	const initialPicks = samplePicks(
		movies.filter((m) => matchesChoice(m, choice)),
		new Set(),
		Math.random,
	).map((m) => m.media.id);

	return (
		<div className={styles.wrapper}>
			{/* The questions carry the page; the heading is for screen readers and search. */}
			<h1 className={styles.sr_only}>{dict.explore.title}</h1>
			<ExplorePicker
				movies={movies}
				initialChoice={choice}
				initialPicks={initialPicks}
			/>
		</div>
	);
}
