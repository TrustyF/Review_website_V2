import { db } from "@/server/db/client";
import {
	resolveEmailBanner,
	resolveEmailPoster,
} from "@/server/resolvers/poster-resolver";
import { toAbsoluteUrl } from "@/server/lib/site-url";
import {
	renderDigestBannerDataUri,
	resolveDigestBannerImage,
} from "@/server/email/digest-banner-image";
import type LatestActivityEmail from "@/emails/latest-activity-email";
import {
	EnrichmentStatus,
	MediaStatus,
	MediaType,
	type Prisma,
	UserRole,
} from "@prisma/client";
import type { Locale } from "@/lib/i18n/get-locale";
import { getDictionaryForLocale } from "@/lib/i18n/get-dictionary";

// Shared by send-weekly-digest.ts (real send) and admin preview route — same query/prop logic, so preview always matches what gets mailed.

const DIGEST_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_RECENT_WATCHES = 6;
const MAX_LATEST_REVIEWS = 3;
const MAX_ANTICIPATED_RELEASES = 6;
const ANTICIPATED_RELEASED_WEEKS = 4;
const ANTICIPATED_SOON_MONTHS = 2;
// Shown this recently → only used as filler. Just under 3 weeks to absorb cron jitter.
const ANTICIPATED_REPEAT_COOLDOWN_DAYS = 20;
const ANTICIPATED_POOL_SIZE = 50;
// ~2 lines on the 100px card; many mail clients ignore CSS line-clamp, so cut server-side.
const ANTICIPATED_TITLE_MAX_CHARS = 28;
const DAY_MS = 24 * 60 * 60 * 1000;
const SCREEN_MEDIA_TYPES: MediaType[] = [
	MediaType.MOVIE,
	MediaType.SHORT,
	MediaType.TVSHOW,
];

const MEDIA_SELECT = {
	id: true,
	title: true,
	titleFr: true,
	type: true,
	posterPath: true,
	bannerPath: true,
	externalId: true,
	releaseDate: true,
} as const;

type MediaSelection = {
	id: number;
	title: string;
	titleFr: string | null;
	type: MediaType;
	posterPath: string | null;
	bannerPath: string | null;
	externalId: string | null;
	releaseDate: Date | null;
};

// Falls back to English silently when untranslated — see Review.bodyFr.
function localizedTitle(media: MediaSelection, locale: Locale): string {
	return locale === "fr" ? (media.titleFr ?? media.title) : media.title;
}

const PLACEHOLDER_POSTER_SRC = "/posters/placeholder.jpg";

async function toPosterSrc(media: MediaSelection): Promise<string> {
	if (!media.posterPath) return toAbsoluteUrl(PLACEHOLDER_POSTER_SRC);
	const src = await resolveEmailPoster(
		media.id,
		media.type,
		media.externalId,
		media.posterPath,
	);
	return toAbsoluteUrl(src ?? PLACEHOLDER_POSTER_SRC);
}

async function toBannerSrc(media: MediaSelection): Promise<string | null> {
	const src = await resolveEmailBanner(
		media.id,
		media.type,
		media.externalId,
		media.bannerPath,
		media.posterPath,
	);
	return src ? toAbsoluteUrl(src) : null;
}

function formatWatchedDate(date: Date, locale: Locale): string {
	return date.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
}

// Long month, matching the banner's "WEEKLY DIGEST · <date>" subtitle —
// distinct from formatWatchedDate's shorter "Aug 12, 2026" review byline.
function formatDigestDate(date: Date, locale: Locale): string {
	return date.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", {
		month: "long",
		day: "numeric",
		year: "numeric",
	});
}

// Cuts at the last word boundary that fits, falling back to a hard cut for one long word.
function capTitle(title: string, max: number): string {
	if (title.length <= max) return title;
	const cut = title.slice(0, max - 1);
	const lastSpace = cut.lastIndexOf(" ");
	return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

// Upcoming only: "in 3 days" / "next week" / "in 2 months".
function releaseLabel(releaseDate: Date | null, locale: Locale): string | null {
	if (!releaseDate) return null;
	const days = Math.ceil((releaseDate.getTime() - Date.now()) / DAY_MS);
	const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
	if (days < 7) return rtf.format(days, "day");
	if (days < 30) return rtf.format(Math.round(days / 7), "week");
	return rtf.format(Math.round(days / 30.44), "month");
}

// Admin watchlist, unrated. upcoming: UPCOMING within ANTICIPATED_SOON_MONTHS; outNow: released within ANTICIPATED_RELEASED_WEEKS.
// Each: not featured recently first, then closest release date to today.
async function getAnticipatedReleases(): Promise<{
	upcoming: MediaSelection[];
	outNow: MediaSelection[];
}> {
	const now = new Date();
	const releasedCutoff = new Date(now);
	releasedCutoff.setDate(
		releasedCutoff.getDate() - ANTICIPATED_RELEASED_WEEKS * 7,
	);
	const soonCutoff = new Date(now);
	soonCutoff.setMonth(soonCutoff.getMonth() + ANTICIPATED_SOON_MONTHS);
	const cooldownCutoff =
		now.getTime() - ANTICIPATED_REPEAT_COOLDOWN_DAYS * DAY_MS;

	const findPool = (releaseFilter: Prisma.MediaWhereInput) =>
		db.watchlistItem.findMany({
			where: {
				user: { role: UserRole.ADMIN },
				media: {
					type: { in: SCREEN_MEDIA_TYPES },
					enrichmentStatus: EnrichmentStatus.DONE,
					isAdult: false,
					isDeleted: false,
					...releaseFilter,
					NOT: { review: { rating: { not: null } } },
				},
			},
			include: {
				media: { select: { ...MEDIA_SELECT, digestFeaturedAt: true } },
			},
			take: ANTICIPATED_POOL_SIZE,
			distinct: ["mediaId"],
		});
	const [upcomingItems, outNowItems] = await Promise.all([
		findPool({
			status: MediaStatus.UPCOMING,
			releaseDate: { gt: now, lte: soonCutoff },
		}),
		findPool({ releaseDate: { gte: releasedCutoff, lte: now } }),
	]);

	const recentlyFeatured = (m: { digestFeaturedAt: Date | null }) =>
		m.digestFeaturedAt !== null &&
		m.digestFeaturedAt.getTime() > cooldownCutoff;
	const distance = (m: { releaseDate: Date | null }) =>
		Math.abs((m.releaseDate?.getTime() ?? 0) - now.getTime());

	const pick = (items: typeof upcomingItems) =>
		items
			.map((item) => item.media)
			.sort(
				(a, b) =>
					Number(recentlyFeatured(a)) - Number(recentlyFeatured(b)) ||
					distance(a) - distance(b),
			)
			.slice(0, MAX_ANTICIPATED_RELEASES);

	return { upcoming: pick(upcomingItems), outNow: pick(outNowItems) };
}

// Per-recipient URL (signed with recipient's user id), built by caller
export type DigestEmailProps = Omit<
	Parameters<typeof LatestActivityEmail>[0],
	"unsubscribeUrl"
> & {
	// Not rendered; the real send stamps these with digestFeaturedAt.
	anticipatedMediaIds: number[];
};

// null when no rating/review activity past week (digest skipped; preview has nothing real to render). Same admin-content scope as activity-actions.ts's getActivityFeed.
// persistBanner: sends store the banner (emails link to it); previews inline it, leaving no files.
export async function buildDigestEmailProps(
	locale: Locale,
	{ persistBanner }: { persistBanner: boolean },
): Promise<DigestEmailProps | null> {
	const since = new Date(Date.now() - DIGEST_WINDOW_MS);

	const [latestReviewed, recentlyRated] = await Promise.all([
		// Manually curated via /admin/digest's review picker, not auto-picked
		// by recency — see rating.prisma's `inDigest` field.
		db.review.findMany({
			where: {
				inDigest: true,
				media: { isAdult: false, isDeleted: false },
			},
			orderBy: [
				{ reviewDate: { sort: "desc", nulls: "last" } },
				{ createDate: "desc" },
			],
			take: MAX_LATEST_REVIEWS,
			select: {
				mediaId: true,
				rating: true,
				reviewDate: true,
				body: true,
				bodyFr: true,
				media: { select: MEDIA_SELECT },
			},
		}),
		db.review.findMany({
			where: {
				createDate: { gte: since },
				media: { isAdult: false, isDeleted: false },
			},
			orderBy: { createDate: "desc" },
			take: MAX_RECENT_WATCHES + MAX_LATEST_REVIEWS,
			select: {
				mediaId: true,
				rating: true,
				media: { select: MEDIA_SELECT },
			},
		}),
	]);

	if (latestReviewed.length === 0 && recentlyRated.length === 0) return null;

	const dict = getDictionaryForLocale(locale);
	const anticipatedRaw = await getAnticipatedReleases();
	const toReleaseCard = async (media: MediaSelection, withLabel: boolean) => ({
		title: capTitle(localizedTitle(media, locale), ANTICIPATED_TITLE_MAX_CHARS),
		mediaUrl: toAbsoluteUrl(`/media/${media.id}`),
		posterSrc: await toPosterSrc(media),
		rating: null,
		releaseLabel: withLabel ? releaseLabel(media.releaseDate, locale) : null,
	});
	const [anticipatedReleases, outNowReleases] = await Promise.all([
		Promise.all(anticipatedRaw.upcoming.map((m) => toReleaseCard(m, true))),
		Promise.all(anticipatedRaw.outNow.map((m) => toReleaseCard(m, false))),
	]);

	const latestReviews = await Promise.all(
		latestReviewed.map(async (review) => ({
			title: localizedTitle(review.media, locale),
			mediaUrl: toAbsoluteUrl(`/media/${review.mediaId}`),
			posterSrc: await toPosterSrc(review.media),
			releaseYear: review.media.releaseDate
				? String(review.media.releaseDate.getFullYear())
				: null,
			rating: review.rating,
			watchedDateLabel: formatWatchedDate(review.reviewDate!, locale),
			// Falls back to English silently when untranslated — see Review.bodyFr.
			body: locale === "fr" ? (review.bodyFr ?? review.body) : review.body,
		})),
	);

	const latestReviewedMediaIds = new Set(
		latestReviewed.map((review) => review.mediaId),
	);
	const recentWatches = await Promise.all(
		recentlyRated
			.filter((review) => !latestReviewedMediaIds.has(review.mediaId))
			.slice(0, MAX_RECENT_WATCHES)
			.map(async (review) => ({
				title: localizedTitle(review.media, locale),
				mediaUrl: toAbsoluteUrl(`/media/${review.mediaId}`),
				posterSrc: await toPosterSrc(review.media),
				rating: review.rating,
			})),
	);

	// Admin override always wins over automatic backdrop.
	const settings = await db.settings.findUnique({ where: { id: 1 } });
	const featuredMedia =
		latestReviewed[0]?.media ?? recentlyRated[0]?.media ?? null;
	const bannerSrc = settings?.digestBannerImage
		? toAbsoluteUrl(settings.digestBannerImage)
		: featuredMedia
			? await toBannerSrc(featuredMedia)
			: null;

	const dateLabel = formatDigestDate(new Date(), locale);
	const bannerContent = {
		bannerSrc,
		headline:
			dict.digest.weeklyDigestFallbackHeadline.toLocaleUpperCase(locale),
		dateLabel,
	};
	let composedBannerSrc: string | null;
	if (persistBanner) {
		const storedPath = await resolveDigestBannerImage(bannerContent, locale);
		composedBannerSrc = storedPath ? toAbsoluteUrl(storedPath) : null;
	} else {
		composedBannerSrc = await renderDigestBannerDataUri(bannerContent);
	}

	return {
		dict,
		bannerSrc,
		composedBannerSrc,
		dateLabel,
		latestReviews,
		recentWatches,
		anticipatedReleases,
		outNowReleases,
		anticipatedMediaIds: [
			...anticipatedRaw.upcoming,
			...anticipatedRaw.outNow,
		].map((media) => media.id),
		activityUrl: toAbsoluteUrl("/activity"),
		accountUrl: toAbsoluteUrl("/account/settings"),
	};
}
