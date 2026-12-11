import { Suspense } from "react";
import { auth } from "@/auth";
import { db, dbPublic } from "@/server/db/client";
import { toMediaRecord } from "@/components/media/types";
import { FeaturedReview } from "@/components/home/featured-review/featured-review";
import { RecentMoviesSection } from "@/components/home/recent-movies-section/recent-movies-section";
import { RecentlyAddedSection } from "@/components/home/recently-added-section/recently-added-section";
import { MyWatchlistSection } from "@/components/home/my-watchlist-section/my-watchlist-section";
import { AnticipatedReleasesSection } from "@/components/home/anticipated-releases-section/anticipated-releases-section";
import { LazyRecentMediaSection } from "@/components/home/recent-media/lazy-recent-media-section";
import {
	RECENT_MEDIA_GROUPS,
	type RecentMediaGroup,
} from "@/components/home/recent-media/recent-media-groups";
import { YourWatchlistSection } from "@/components/home/your-watchlist-section/your-watchlist-section";
import { ActivitySection } from "@/components/home/activity-section/activity-section";
import { FeaturedListsSection } from "@/components/home/featured-lists-section/featured-lists-section";
import { RecommendationCta } from "@/components/home/recommendation-cta/recommendation-cta";
import { RandomPickSection } from "@/components/home/random-pick/random-pick-section";
import { loadRandomPicks } from "@/components/home/random-pick/random-pick-query";
import { LensRow } from "@/components/home/lens-section/lens-row";
import {
	loadHiddenGemsRow,
	loadRandomLensRow,
} from "@/components/home/lens-section/lens-query";
import { HiddenGemsSection } from "@/components/home/lens-section/hidden-gems-section";
import { PersonSpotlightSection } from "@/components/home/person-spotlight-section/person-spotlight-section";
import { ForYouSection } from "@/components/home/for-you-section/for-you-section";
import { FinderSection } from "@/components/home/finder-section/finder-section";
import { ExplorePromo } from "@/components/home/explore-promo/explore-promo";
import { sample } from "@/components/home/home-rotation";
import {
	EnrichmentStatus,
	MediaStatus,
	MediaType,
	Prisma,
	UserRole,
} from "@prisma/client";
import styles from "./page.module.sass";

// Extra reviewed items in FeaturedReview's picker strip, beyond the featured one itself.
const RECENT_REVIEWS_COUNT = 6;
// Newest non-featured reviews always in the hero; the remaining slots rotate through older ones.
const HERO_NEWEST = 3;
const HERO_SIZE = 1 + RECENT_REVIEWS_COUNT;
// OneRowMediaGrid shows at most 6 (its $max-columns); fetching more would hide cards that
// "From the archive" still excludes.
const RECENT_MOVIES_COUNT = 6;
const RECENTLY_ADDED_COUNT = 6;
// Titles the hero and "Recently added" can show above "Recent releases", which overfetches by this much.
const SHOWN_ABOVE_MAX = HERO_SIZE + RECENTLY_ADDED_COUNT;
const MY_WATCHLIST_COUNT = 6;
const ANTICIPATED_RELEASES_COUNT = 3;
// How far back "recent" reaches for getRecentMovies.
const RECENT_MOVIES_MONTHS = 2;
// How far back an already-released title still counts as "in theaters" for getAnticipatedReleases.
const ANTICIPATED_RELEASED_WEEKS = 3;
// How far out an UPCOMING release can be and still count as "soon" for getAnticipatedReleases.
const ANTICIPATED_SOON_MONTHS = 2;
// Floor below which the date filter is dropped, so the section doesn't look sparse after a quiet stretch.
const MIN_RECENT_MOVIES = 6;

// Every type-specific relation toMediaRecord might need — the reviewed feed spans all media types.
const EVERY_TYPE_RELATION = {
	movie: true,
	tvShow: true,
	manga: true,
	comic: true,
	game: true,
	book: true,
} as const;

// Screen releases only — these home sections cover movies/shorts/TV, not the full catalog.
const RECENT_MEDIA_GROUP_KEYS = Object.keys(
	RECENT_MEDIA_GROUPS,
) as RecentMediaGroup[];

const SCREEN_MEDIA_TYPES: MediaType[] = [
	MediaType.MOVIE,
	MediaType.SHORT,
	MediaType.TVSHOW,
];

// Recent releases *you've rated* — not just "what's new" (that's RecentMediaListPage's job). Scoped to RECENT_MOVIES_MONTHS, but the date filter drops entirely below MIN_RECENT_MOVIES rather than showing a half-empty section.
// excludeIds (the hero's and "Recently added" titles) is applied after an overfetch, so this query doesn't wait on theirs.
async function getRecentMovies(excludeIds: Promise<number[]>) {
	const cutoff = new Date();
	cutoff.setMonth(cutoff.getMonth() - RECENT_MOVIES_MONTHS);
	const where: Prisma.MediaWhereInput = {
		type: { in: SCREEN_MEDIA_TYPES },
		enrichmentStatus: EnrichmentStatus.DONE,
		isAdult: false,
		review: { rating: { not: null } },
	};
	const include = { movie: true, tvShow: true, review: true } as const;

	const [recent, exclude] = await Promise.all([
		dbPublic.media.findMany({
			where: { ...where, releaseDate: { gte: cutoff } },
			include,
			orderBy: { releaseDate: "desc" },
			take: RECENT_MOVIES_COUNT + SHOWN_ABOVE_MAX,
		}),
		excludeIds,
	]);
	const excluded = new Set(exclude);
	const fresh = recent.filter((m) => !excluded.has(m.id));
	if (fresh.length >= MIN_RECENT_MOVIES) {
		return fresh.slice(0, RECENT_MOVIES_COUNT);
	}

	const fallback = await dbPublic.media.findMany({
		where,
		include,
		orderBy: { releaseDate: "desc" },
		take: MIN_RECENT_MOVIES + SHOWN_ABOVE_MAX,
	});
	return fallback
		.filter((m) => !excluded.has(m.id))
		.slice(0, MIN_RECENT_MOVIES);
}

// What's on the ADMIN account's watchlist (not an aggregate of visitor watchlists) that's worth anticipating: UPCOMING with a confirmed date within ANTICIPATED_SOON_MONTHS, or released within ANTICIPATED_RELEASED_WEEKS ("in theaters"), and not yet rated. Excludes older backlog.
// Queried from WatchlistItem, not dbPublic, so isDeleted/status are filtered explicitly here since this deliberately includes unreleased media.
async function getAnticipatedReleases() {
	const cutoff = new Date();
	cutoff.setDate(cutoff.getDate() - ANTICIPATED_RELEASED_WEEKS * 7);
	const soonCutoff = new Date();
	soonCutoff.setMonth(soonCutoff.getMonth() + ANTICIPATED_SOON_MONTHS);

	const items = await db.watchlistItem.findMany({
		where: {
			user: { role: UserRole.ADMIN },
			media: {
				type: { in: SCREEN_MEDIA_TYPES },
				enrichmentStatus: EnrichmentStatus.DONE,
				isAdult: false,
				isDeleted: false,
				OR: [
					{
						status: MediaStatus.UPCOMING,
						releaseDate: { gte: new Date(), lte: soonCutoff },
					},
					{ releaseDate: { gte: cutoff } },
				],
				NOT: { review: { rating: { not: null } } },
			},
		},
		include: {
			media: { include: { movie: true, tvShow: true, review: true } },
		},
		orderBy: { media: { releaseDate: { sort: "asc", nulls: "last" } } },
		take: ANTICIPATED_RELEASES_COUNT,
		distinct: ["mediaId"],
	});

	return items.map((item) => item.media);
}

// Latest rated titles of every type, by "watched on" date. excludeIds drops what the hero already shows.
async function getRecentlyAdded(excludeIds: number[]) {
	return dbPublic.media.findMany({
		where: {
			enrichmentStatus: EnrichmentStatus.DONE,
			isAdult: false,
			id: { notIn: excludeIds },
			review: {
				rating: { not: null },
				// OR: [{ body: null }, { body: "" }],
			},
		},
		include: { ...EVERY_TYPE_RELATION, review: true },
		orderBy: { review: { createDate: "desc" } },
		take: RECENTLY_ADDED_COUNT,
	});
}

// The ADMIN account's watchlist (not the visitor's) — same "whose watchlist" convention as getAnticipatedReleases, just without that function's release-date/unrated filtering. Newest-added first. excludeIds drops anything already shown in "Anticipated releases".
async function getMyWatchlist(excludeIds: number[]) {
	const items = await db.watchlistItem.findMany({
		where: {
			user: { role: UserRole.ADMIN },
			mediaId: { notIn: excludeIds },
			media: { isDeleted: false },
		},
		include: { media: { include: { ...EVERY_TYPE_RELATION, review: true } } },
		orderBy: { addedAt: "desc" },
		take: MY_WATCHLIST_COUNT,
	});

	return items.map((item) => item.media);
}

// Shared by both queries below so featured vs. recent are only ever distinguished by the `featured` condition.
const REVIEWED_REVIEW_WHERE: Prisma.ReviewWhereInput = {
	AND: [{ body: { not: null } }, { body: { not: "" } }],
};
// Book/comic/manga never get bannerPath; hero card looks bare. Excluded here so banner-less review doesn't consume featured slot.
const NO_BANNER_MEDIA_TYPES: MediaType[] = [
	MediaType.BOOK,
	MediaType.COMIC,
	MediaType.MANGA,
];
const REVIEWED_WHERE: Prisma.MediaWhereInput = {
	enrichmentStatus: EnrichmentStatus.DONE,
	isAdult: false,
	type: { notIn: NO_BANNER_MEDIA_TYPES },
	review: REVIEWED_REVIEW_WHERE,
};
const REVIEWED_ORDER_BY: Prisma.MediaOrderByWithRelationInput[] = [
	{ review: { reviewDate: { sort: "desc", nulls: "last" } } },
	{ review: { createDate: "desc" } },
];

// Featured first, then the newest few non-featured (2x-overfetched); the rest of the strip is filled at random from older written reviews, so the hero changes between visits.
async function getFeaturedReviewItems() {
	const take = HERO_SIZE;
	const include = { ...EVERY_TYPE_RELATION, review: true } as const;
	const [featured, recent, pool] = await Promise.all([
		dbPublic.media.findMany({
			where: {
				...REVIEWED_WHERE,
				review: { ...REVIEWED_REVIEW_WHERE, featured: true },
			},
			include,
			orderBy: REVIEWED_ORDER_BY,
			take,
		}),
		dbPublic.media.findMany({
			where: REVIEWED_WHERE,
			include,
			orderBy: REVIEWED_ORDER_BY,
			take: take * 2,
		}),
		dbPublic.media.findMany({ where: REVIEWED_WHERE, select: { id: true } }),
	]);

	const featuredIds = new Set(featured.map((m) => m.id));
	const head = [
		...featured,
		...recent.filter((m) => !featuredIds.has(m.id)).slice(0, HERO_NEWEST),
	].slice(0, take);
	const headIds = new Set(head.map((m) => m.id));
	const randomIds = sample(
		pool.map((m) => m.id).filter((id) => !headIds.has(id)),
		take - head.length,
	);
	const random =
		randomIds.length > 0
			? await dbPublic.media.findMany({
					where: { id: { in: randomIds } },
					include,
				})
			: [];

	return [...head, ...random].sort(compareReviewRecency);
}

// Comparator to re-sort merged pool with same precedence as REVIEWED_ORDER_BY
function compareReviewRecency(
	a: { review: { reviewDate: Date | null; createDate: Date } | null },
	b: { review: { reviewDate: Date | null; createDate: Date } | null },
): number {
	const aDate = a.review?.reviewDate;
	const bDate = b.review?.reviewDate;
	if (aDate && bDate) return bDate.getTime() - aDate.getTime();
	if (aDate) return -1;
	if (bDate) return 1;
	return b.review!.createDate.getTime() - a.review!.createDate.getTime();
}

// Streamed rows below the fold — each awaits only what it needs, so none of them hold up the first paint.
async function AnticipatedRow({
	anticipated,
}: {
	anticipated: Promise<AnticipatedMedia[]>;
}) {
	return (
		<AnticipatedReleasesSection
			items={(await anticipated).map(toMediaRecord)}
		/>
	);
}

async function LensRowSection({
	lens,
}: {
	lens: ReturnType<typeof loadRandomLensRow>;
}) {
	const initial = await lens;
	return initial ? <LensRow initial={initial} /> : null;
}

async function MyWatchlistRow({
	anticipated,
}: {
	anticipated: Promise<AnticipatedMedia[]>;
}) {
	const excludeIds = (await anticipated).map((m) => m.id);
	const raw = await getMyWatchlist(excludeIds);
	return <MyWatchlistSection items={raw.map(toMediaRecord)} />;
}

type AnticipatedMedia = Awaited<
	ReturnType<typeof getAnticipatedReleases>
>[number];

export default async function HomePage() {
	// dbPublic excludes soft-deleted media. The hero, "Recently added" and "Recent releases" block the first paint;
	// everything else starts now but is awaited inside its own Suspense boundary.
	const reviewedPromise = getFeaturedReviewItems();
	const heroIds = reviewedPromise.then((items) => items.map((m) => m.id));
	// Each row skips titles already shown in the rows above it.
	const recentlyAddedPromise = heroIds.then(getRecentlyAdded);
	const recentMoviesPromise = getRecentMovies(
		Promise.all([heroIds, recentlyAddedPromise]).then(([hero, added]) => [
			...hero,
			...added.map((m) => m.id),
		]),
	);
	const anticipatedPromise = getAnticipatedReleases();
	// Everything above "From the archive". Anticipated is unrated, so it can't overlap.
	const archiveExcludeIds = Promise.all([
		reviewedPromise,
		recentlyAddedPromise,
		recentMoviesPromise,
	]).then((sections) => sections.flat().map((m) => m.id));
	const archivePicksPromise = archiveExcludeIds.then(loadRandomPicks);
	// The themed row sits below the archive, so it skips that too.
	const lensExcludeIds = Promise.all([
		archiveExcludeIds,
		archivePicksPromise,
	]).then(([above, picks]) => [...above, ...picks.map((m) => m.id)]);
	const lensPromise = lensExcludeIds.then((ids) =>
		loadRandomLensRow(null, ids),
	);
	// Hidden gems sits below the lens row, so it skips that too.
	const gemsPromise = Promise.all([lensExcludeIds, lensPromise]).then(
		([above, lens]) =>
			loadHiddenGemsRow([...above, ...(lens?.items.map((m) => m.id) ?? [])]),
	);
	const [reviewed, recentlyAddedRaw, recentMoviesRaw, session] =
		await Promise.all([
			reviewedPromise,
			recentlyAddedPromise,
			recentMoviesPromise,
			auth(),
		]);
	const userId = session?.user?.id;
	const isAdmin = session?.user?.role === UserRole.ADMIN;

	const reviewedList = reviewed.map(toMediaRecord);
	const recentMovies = recentMoviesRaw.map(toMediaRecord);
	const recentlyAdded = recentlyAddedRaw.map(toMediaRecord);
	// The lazy read/played rows further down skip these too.
	const recentlyAddedIds = recentlyAdded.map((m) => m.id);

	return (
		<div className={styles.wrapper}>
			<FeaturedReview items={reviewedList} />
			<Suspense>
				<FinderSection />
			</Suspense>
			<ExplorePromo />
			<RecentlyAddedSection items={recentlyAdded} />
			<RecentMoviesSection items={recentMovies} />
			<Suspense>
				<AnticipatedRow anticipated={anticipatedPromise} />
			</Suspense>
			<Suspense>
				<RandomPickSection
					excludeIds={archiveExcludeIds}
					picks={archivePicksPromise}
				/>
			</Suspense>
			<Suspense>
				<FeaturedListsSection />
			</Suspense>
			<Suspense>
				<LensRowSection lens={lensPromise} />
			</Suspense>
			{/* The admin's own watchlist already shows as MyWatchlistSection. */}
			{userId && !isAdmin && (
				<>
					<Suspense>
						<YourWatchlistSection userId={userId} />
					</Suspense>
					<Suspense>
						<ForYouSection userId={userId} />
					</Suspense>
				</>
			)}
			<Suspense>
				<HiddenGemsSection row={gemsPromise} />
			</Suspense>
			<Suspense>
				<PersonSpotlightSection />
			</Suspense>
			{/* Lazily fetched client-side on scroll. */}
			{RECENT_MEDIA_GROUP_KEYS.map((group) => (
				<LazyRecentMediaSection
					key={group}
					group={group}
					excludeIds={recentlyAddedIds}
				/>
			))}
			<Suspense>
				<MyWatchlistRow anticipated={anticipatedPromise} />
			</Suspense>
			{/* Admins get no CTA, so the activity preview takes the full width. */}
			{isAdmin ? (
				<Suspense>
					<ActivitySection />
				</Suspense>
			) : (
				<div className={styles.split}>
					<Suspense>
						<ActivitySection />
					</Suspense>
					<aside className={styles.side}>
						<RecommendationCta signedIn={Boolean(userId)} />
					</aside>
				</div>
			)}
		</div>
	);
}
