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
export const EXPLORE_MIN_RATING = 6;
export const PICK_COUNT = 6;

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

// The picker's slice of a movie: its card plus the moods worked out server-side.
export type ExploreMovie = { media: MediaCardRecord; moods: MoodKey[] };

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

// Answers read off a random movie, so there's always a match; prefers sets with a full row of picks.
export function surpriseChoice(
	movies: ExploreMovie[],
	random: () => number,
): ExploreChoice | null {
	const pool = movies.filter((m) => m.moods.length > 0 && timeKeyFor(m.media));
	let best: ExploreChoice | null = null;
	let bestCount = 0;
	for (let i = 0; i < 20 && pool.length > 0; i++) {
		const { media, moods } = pool[Math.floor(random() * pool.length)]!;
		const choice: ExploreChoice = {
			mood: moods[Math.floor(random() * moods.length)]!,
			time: timeKeyFor(media),
			effort: effortKeyFor(media),
		};
		const count = movies.filter((m) => matchesChoice(m, choice)).length;
		if (count >= PICK_COUNT) return choice;
		if (count > bestCount) [best, bestCount] = [choice, count];
	}
	return best;
}

// Random handful, best-rated first; skips `shown` unless that leaves too few.
export function samplePicks(
	matches: ExploreMovie[],
	shown: ReadonlySet<number>,
	random: () => number,
): ExploreMovie[] {
	const fresh = matches.filter((m) => !shown.has(m.media.id));
	const pool = [...(fresh.length >= PICK_COUNT ? fresh : matches)];
	const n = Math.min(PICK_COUNT, pool.length);
	// Partial Fisher-Yates, same as home-rotation's sample().
	for (let i = 0; i < n; i++) {
		const j = i + Math.floor(random() * (pool.length - i));
		[pool[i], pool[j]] = [pool[j]!, pool[i]!];
	}
	return pool
		.slice(0, n)
		.sort(
			(a, b) => (b.media.review?.rating ?? 0) - (a.media.review?.rating ?? 0),
		);
}
