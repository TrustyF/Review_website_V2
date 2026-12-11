import type { MediaCardRecord } from "@/components/media/types";

// Shared by the server page and the client picker; no server imports here.

export type MoodKey =
	| "funny"
	| "feelgood"
	| "thrilling"
	| "scary"
	| "mindbending"
	| "epic";
export type TimeKey = "short" | "regular" | "long";
export type EffortKey = "easy" | "medium" | "hard";

// Runtime in minutes, both ends inclusive.
const TIMES: Record<TimeKey, { min?: number; max?: number }> = {
	short: { max: 99 },
	regular: { min: 100, max: 130 },
	long: { min: 131 },
};

// Review.difficulty's 0/1/2; unset counts as easy, same as the catalog's filter.
const EFFORTS: Record<EffortKey, number> = { easy: 0, medium: 1, hard: 2 };

export const MOOD_KEYS: MoodKey[] = [
	"funny",
	"feelgood",
	"thrilling",
	"scary",
	"mindbending",
	"epic",
];
export const TIME_KEYS = Object.keys(TIMES) as TimeKey[];
export const EFFORT_KEYS = Object.keys(EFFORTS) as EffortKey[];

// Out of 10; every suggestion is at least this good.
export const EXPLORE_MIN_RATING = 5;
// Two full rows at the grid's widest (6 across); narrower screens show fewer.
export const PICK_ROWS = 2;
export const PICK_COUNT = 6 * PICK_ROWS;

// Keywords that alone make a film mind-bending.
const MIND_BENDING_STRONG = new Set([
	"alternate reality",
	"alternate timeline",
	"determinism",
	"dream world",
	"identity crisis",
	"loss of sense of reality",
	"memory manipulation",
	"mind bending",
	"mind-blowing",
	"paradox",
	"parallel world",
	"reverse chronology",
	"simulated reality",
	"subconscious",
	"time loop",
	"time paradox",
	"time-manipulation",
	"twist",
	"twist ending",
]);

// Too common to count alone (Reservoir Dogs is nonlinear, Fargo is "complex"); two of them, or one on a sci-fi film, do.
const MIND_BENDING_WEAK = new Set([
	"amnesia",
	"artificial intelligence",
	"dream",
	"dreams",
	"existentialism",
	"hallucination",
	"high concept",
	"memory loss",
	"nonlinear timeline",
	"philosophical",
	"psychological thriller",
	"surreal",
	"surrealism",
	"time travel",
	"virtual reality",
]);

// TMDB tags plenty of crime films and dramas as Comedy; these keywords show the comedy leads.
const COMEDY_KEYWORD =
	/comed|parody|satire|spoof|hilarious|absurd|slapstick|witty|farce|amused|playful|whimsical|black humor|zom-com/;

const FEEL_GOOD_KEYWORDS = new Set([
	"cheerful",
	"feel-good",
	"heartwarming",
	"joyful",
	"joyous",
	"uplifting",
	"wholesome",
]);

// One title can fit several moods, but each mood drops genres that pull the tone elsewhere
// (Shaun of the Dead is Horror + Comedy: funny, not scary).
export function moodsFor(genres: string[], keywords: string[]): MoodKey[] {
	const g = new Set(genres);
	const any = (...names: string[]) => names.some((n) => g.has(n));
	const count = (set: Set<string>) => keywords.filter((k) => set.has(k)).length;
	const moods: MoodKey[] = [];

	// Comedy-dramas only when the keywords say the comedy leads.
	const funny =
		any("Comedy") &&
		!any("Thriller") &&
		(!any("Drama") || keywords.some((k) => COMEDY_KEYWORD.test(k)));
	if (funny) moods.push("funny");

	const dark = any("Horror", "Thriller", "War", "Crime", "Mystery", "Action");
	const heavy = any("Drama") && !any("Comedy", "Family");
	if (
		!dark &&
		!heavy &&
		(any("Family") ||
			(any("Music") && !any("Drama")) ||
			(any("Animation") && funny) ||
			(any("Romance") && funny) ||
			count(FEEL_GOOD_KEYWORDS) > 0)
	)
		moods.push("feelgood");

	// Action adventures and fantasies read as epic rather than edge-of-your-seat.
	if (
		(any("Thriller") || (any("Action") && !any("Adventure", "Fantasy"))) &&
		!any("Comedy", "Family", "Horror")
	)
		moods.push("thrilling");

	// Horror musicals (Sweeney Todd) aren't what someone asking for scary wants.
	const musical = any("Music") || keywords.includes("musical");
	if (any("Horror") && !any("Comedy", "Action", "Family") && !musical)
		moods.push("scary");

	const weak = count(MIND_BENDING_WEAK);
	if (
		(count(MIND_BENDING_STRONG) > 0 ||
			weak >= 2 ||
			(weak === 1 && any("Science Fiction"))) &&
		!any("Comedy", "Family") &&
		// Endgame's time travel isn't the point of it.
		!keywords.includes("superhero")
	)
		moods.push("mindbending");

	if (
		(any("Adventure") || (any("Fantasy", "War") && any("Action"))) &&
		!any("Comedy", "Family", "Horror", "Documentary")
	)
		moods.push("epic");

	return moods;
}

// The picker's slice of a movie: its card plus the moods and draw weight worked out server-side.
export type ExploreMovie = {
	media: MediaCardRecord;
	moods: MoodKey[];
	weight: number;
};

// How much each signal can add to a movie's base weight of 1. Popularity counts for less:
// it's TMDB's current buzz, and some classics sit at the bottom of it.
const PUBLIC_RATING_PULL = 5;
const POPULARITY_PULL = 2;
// Public ratings at or below the first add nothing; at or above the second, the full pull.
const PUBLIC_RATING_RANGE = [5.5, 8.5] as const;

// A movie's odds of being suggested, 1 to 8; popularityRank is its 0-1 place in the pool.
export function pickWeight(
	publicRating: number | null,
	popularityRank: number,
): number {
	const [low, high] = PUBLIC_RATING_RANGE;
	// 0 is TMDB's "no votes yet", so it counts as average rather than terrible.
	const quality = publicRating
		? Math.min(1, Math.max(0, (publicRating - low) / (high - low)))
		: 0.5;
	return 1 + PUBLIC_RATING_PULL * quality + POPULARITY_PULL * popularityRank;
}

export type ExploreChoice = {
	mood: MoodKey | null;
	time: TimeKey | null;
	effort: EffortKey | null;
};

export function parseMood(value: string | null | undefined): MoodKey | null {
	return MOOD_KEYS.find((k) => k === value) ?? null;
}

export function parseTime(value: string | null | undefined): TimeKey | null {
	return TIME_KEYS.find((k) => k === value) ?? null;
}

export function parseEffort(
	value: string | null | undefined,
): EffortKey | null {
	return EFFORT_KEYS.find((k) => k === value) ?? null;
}

function runtimeOf(media: MediaCardRecord): number | null {
	return media.type === "MOVIE" ? media.movie.runtime : null;
}

function timeKeyFor(media: MediaCardRecord): TimeKey | null {
	const runtime = runtimeOf(media);
	if (!runtime) return null;
	return (
		TIME_KEYS.find((k) => {
			const { min = 0, max = Number.POSITIVE_INFINITY } = TIMES[k];
			return runtime >= min && runtime <= max;
		}) ?? null
	);
}

function effortKeyFor(media: MediaCardRecord): EffortKey | null {
	const difficulty = media.review?.difficulty ?? 0;
	return EFFORT_KEYS.find((k) => EFFORTS[k] === difficulty) ?? null;
}

export function matchesChoice(
	{ media, moods }: ExploreMovie,
	{ mood, time, effort }: ExploreChoice,
): boolean {
	if (mood && !moods.includes(mood)) return false;
	if (time && timeKeyFor(media) !== time) return false;
	if (effort && effortKeyFor(media) !== effort) return false;
	return true;
}

// Surprise me's odds: half the time the typical answer, otherwise one of the other two.
const SURPRISE_EFFORT_WEIGHTS: Record<EffortKey, number> = {
	easy: 2,
	medium: 1,
	hard: 1,
};
const SURPRISE_TIME_WEIGHTS: Record<TimeKey, number> = {
	short: 1,
	regular: 2,
	long: 1,
};

// Difficulty, then length, by the weights above (not by how many films have them, or easy and
// regular would almost always win); the mood comes off a random film that fits, so something always matches.
export function surpriseChoice(
	movies: ExploreMovie[],
	random: () => number,
): ExploreChoice | null {
	function weighted<K extends string>(
		keys: K[],
		weights: Record<K, number>,
	): K | null {
		const total = keys.reduce((sum, k) => sum + weights[k], 0);
		let roll = random() * total;
		for (const k of keys) {
			roll -= weights[k];
			if (roll < 0) return k;
		}
		return keys.at(-1) ?? null;
	}

	const pool = movies.filter((m) => m.moods.length > 0 && timeKeyFor(m.media));
	const effort = weighted(
		EFFORT_KEYS.filter((k) => pool.some((m) => effortKeyFor(m.media) === k)),
		SURPRISE_EFFORT_WEIGHTS,
	);
	if (!effort) return null;
	const atEffort = pool.filter((m) => effortKeyFor(m.media) === effort);
	const time = weighted(
		TIME_KEYS.filter((k) => atEffort.some((m) => timeKeyFor(m.media) === k)),
		SURPRISE_TIME_WEIGHTS,
	);
	const fits = atEffort.filter((m) => timeKeyFor(m.media) === time);
	const { moods } = fits[Math.floor(random() * fits.length)]!;
	return { mood: moods[Math.floor(random() * moods.length)]!, time, effort };
}

// Weighted random handful, best-rated first; skips `shown` unless that leaves too few.
export function samplePicks(
	matches: ExploreMovie[],
	shown: ReadonlySet<number>,
	random: () => number,
): ExploreMovie[] {
	const fresh = matches.filter((m) => !shown.has(m.media.id));
	const pool = fresh.length >= PICK_COUNT ? fresh : matches;
	// Weighted draw without repeats (Efraimidis-Spirakis): the highest random^(1/weight) win.
	return pool
		.map((movie) => ({ movie, key: random() ** (1 / movie.weight) }))
		.sort((a, b) => b.key - a.key)
		.slice(0, PICK_COUNT)
		.map(({ movie }) => movie)
		.sort(
			(a, b) => (b.media.review?.rating ?? 0) - (a.media.review?.rating ?? 0),
		);
}
