import { ReactNode, Suspense } from "react";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getMediaCore } from "./get-media";
import { toMediaRecord, MediaRecord } from "@/components/media/types";
import { posterRatioFor } from "@/components/media/poster-ratio";
import { StarIcon } from "@/components/media/icons/star-icon";
import { HeartIcon } from "@/components/media/icons/heart-icon";
import { BackButton } from "@/components/ui/back-button/back-button";
import { TrailerCard } from "@/components/media/trailer/trailer-card";
import { MediaTitle } from "@/components/media/primitives/title";
import { MediaEditButton } from "@/components/media/primitives/edit-button";
import { formatRuntime } from "@/components/media/primitives/runtime";
import { PosterEditTrigger } from "@/components/media/media-management/media-detail-inline-editor/poster-edit-trigger";
import { BannerEditTrigger } from "@/components/media/media-management/media-detail-inline-editor/banner-edit-trigger";
import { MediaPublishButton } from "@/components/media/media-management/media-detail-inline-editor/media-publish-button";
import {
	MediaOverview,
	OverviewLeadProvider,
} from "@/components/media/media-cards/media-card/review";
import { ReviewBodyEditTrigger } from "@/components/media/media-management/media-detail-inline-editor/review-body-edit-trigger";
import { AddToListButtonSection } from "@/components/lists/add-to-list-button/add-to-list-button-section";
import { AddToWatchlistButtonSection } from "@/components/watchlist/add-to-watchlist-button/add-to-watchlist-button-section";
import { WatchedButtonSection } from "@/components/watched/watched-button/watched-button-section";
import { SignedOutMediaActions } from "@/components/watchlist/add-to-watchlist-button/signed-out-media-actions";
import { auth } from "@/auth";
import { BANNER_GRAIN_OPACITY } from "@/server/resolvers/poster-resolver";
import { MediaDirectorCredit, MediaCreditsDetails } from "./credits-section";
import { MediaChangeLogSection } from "./change-log-section";
import { MediaSimilarSection } from "./similar-section";
import { MediaCollectionSection } from "./collection-section";
import { MediaDetailHeaderMobile } from "./media-detail-header-mobile";
import { LayoutToggle } from "./layout-toggle";
import { isNewMediaLayout } from "./media-layout";
import styles from "./media-detail.module.sass";
import { Tooltip } from "@/components/ui/tooltip";
import { Tip } from "@/components/tips/tip/tip";
import { generateMediaMetadata } from "./metadata";
import { MediaStatus } from "@prisma/client";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { buildMediaReviewJsonLd } from "./review-json-ld";
import { SITE_URL } from "@/lib/site-url";

// See metadata.ts — kept there rather than inlined here so this file stays
// about rendering the page, not also building link-preview tags.
export const generateMetadata = generateMediaMetadata;

// Whole numbers, except billions, where rounding would hide too much ($1.4B).
function formatCurrency(value: number, locale: string) {
	return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
		style: "currency",
		currency: "USD",
		notation: "compact",
		maximumFractionDigits: value >= 1e9 ? 1 : 0,
	}).format(value);
}

// "negative" keeps a tiny loss from showing as "-0".
function returnFormatter(locale: string) {
	return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
		maximumFractionDigits: 1,
		signDisplay: "negative",
	});
}

// Covers a confirmed future date and a title merely announced/in-production
// with no date yet (e.g. TMDB "In Production" — see tv-show.ts's TV_STATUS_MAP).
function isUpcomingRelease(
	releaseDate: Date | null,
	status: MediaStatus,
): boolean {
	if (status === MediaStatus.ANNOUNCED || status === MediaStatus.UPCOMING)
		return true;
	return releaseDate != null && releaseDate.getTime() > Date.now();
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className={styles.fact}>
			<dt className={styles.fact_label}>{label}</dt>
			<dd className={styles.fact_value}>{value}</dd>
		</div>
	);
}

// Renders fields that differ between media types — each keeps its data on a
// different relation (media.movie, media.tvShow, ...), picked here by type.
function MediaTypeFacts({
	media,
	dict,
}: {
	media: MediaRecord;
	dict: Dictionary;
}) {
	const facts = dict.mediaDetail.facts;
	switch (media.type) {
		// Budget/revenue/ROI render in the secondary facts
		// instead — nothing left here for movies/shorts.
		case "MOVIE":
		case "SHORT":
			return null;
		case "TVSHOW": {
			const { seasonCount, episodeCount, network } = media.tvShow;
			return (
				<dl className={styles.facts}>
					{network && <Fact label={facts.network} value={network} />}
					{seasonCount != null && (
						<Fact label={facts.seasons} value={String(seasonCount)} />
					)}
					{episodeCount != null && (
						<Fact label={facts.episodes} value={String(episodeCount)} />
					)}
				</dl>
			);
		}
		case "MANGA":
		case "COMIC": {
			const source = media.type === "MANGA" ? media.manga : media.comic;
			return (
				<dl className={styles.facts}>
					{source.volumeCount != null && (
						<Fact label={facts.volumes} value={String(source.volumeCount)} />
					)}
					{source.chapterCount != null && (
						<Fact label={facts.chapters} value={String(source.chapterCount)} />
					)}
				</dl>
			);
		}
		case "GAME": {
			const { platform } = media.game;
			return (
				<dl className={styles.facts}>
					{platform && <Fact label={facts.platform} value={platform} />}
				</dl>
			);
		}
		case "BOOK": {
			const { pageCount, isbn } = media.book;
			return (
				<dl className={styles.facts}>
					{pageCount != null && (
						<Fact label={facts.pages} value={String(pageCount)} />
					)}
					{isbn && <Fact label={facts.isbn} value={isbn} />}
				</dl>
			);
		}
	}
}

export default async function MediaDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const mediaId = Number(id);
	if (!Number.isFinite(mediaId)) notFound();

	const dict = await getDictionary();
	const locale = await getLocale();
	const isNewLayout = await isNewMediaLayout();
	// auth() is JWT-only (src/auth.ts), never hits the DB, so it's free to await
	// up front. Slower sections below run their own queries in their own <Suspense>.
	const session = await auth();
	const raw = await getMediaCore(mediaId);
	if (!raw) notFound();
	// Soft-deleted media stays visible to admins only (the isDeleted banner's
	// restore flow); everyone else gets the same 404 as a nonexistent id.
	if (raw.isDeleted && session?.user?.role !== "ADMIN") notFound();

	const media = toMediaRecord(raw);

	// Falls back to English when untranslated, like Review.bodyFr — see
	// Media.overviewFr. Title is localized inside MediaTitle instead.
	const overview =
		locale === "fr" ? (media.overviewFr ?? media.overview) : media.overview;
	// Same locale fallback as MediaReviewBody. Without body text, the overview takes
	// the body's place instead of sitting in Details (desktop only; mobile keeps it up top).
	const reviewText =
		locale === "fr"
			? (media.review?.bodyFr ?? media.review?.body)
			: media.review?.body;
	const overviewInReview = !!overview && !reviewText;

	const hasMovieSubmodel = media.type === "MOVIE" || media.type === "SHORT";
	// Only these types carry a tagline; falls back to English when untranslated, same as overview.
	const tagline = hasMovieSubmodel
		? locale === "fr"
			? (media.movie.taglineFr ?? media.movie.tagline)
			: media.movie.tagline
		: null;
	// Either language beats no trailer, so each falls back to the other.
	const trailerKey =
		locale === "fr"
			? (media.trailerKeyFr ?? media.trailerKey)
			: (media.trailerKey ?? media.trailerKeyFr);
	const trailerTitle =
		locale === "fr" ? (media.titleFr ?? media.title) : media.title;
	// Follows the overview: above it in the review column when it stands in for the body, else in Details.
	const trailerCard = trailerKey ? (
		<TrailerCard trailerKey={trailerKey} title={trailerTitle} />
	) : null;
	// Desktop only (mobile has both elsewhere): trailer + overview unless both moved to the review column.
	const overviewRowOnDesktop =
		!overviewInReview && (!!trailerCard || !!overview);
	// Same story for runtime — it now sits in the secondary facts
	// instead of the type-specific facts list.
	const runtime = hasMovieSubmodel ? media.movie.runtime : null;
	const runtimeLabel =
		runtime != null ? (formatRuntime(runtime) ?? `${runtime}m`) : null;
	// Same story for budget/revenue/ROI — they now sit in the secondary facts
	// instead of the type-specific facts list.
	const budget = hasMovieSubmodel ? media.movie.budget : null;
	const revenue = hasMovieSubmodel ? media.movie.revenue : null;
	const roi =
		budget != null && revenue != null && budget !== 0
			? (revenue - budget) / budget
			: null;
	// Not type-specific (unlike tagline/runtime/budget/revenue above) — every
	// media type can carry a source's public rating.
	const publicRating = raw.publicRating;
	// null/0 both mean "not rated for difficulty" — same convention
	// MediaPoster's own corner notch uses (see poster.tsx).
	const difficulty = raw.review?.difficulty;
	const liked = raw.review?.liked;
	// Computed here (not inside ReviewBodyEditTrigger) since comparing against
	// Date.now() during a client component's render trips react-hooks/purity.
	const isUpcoming = isUpcomingRelease(media.releaseDate, raw.status);

	const reviewJsonLd = buildMediaReviewJsonLd(
		media,
		media.posterSrc ? `${SITE_URL}${media.posterSrc}` : null,
	);

	const secondaryFacts = (media.releaseDate != null ||
		runtimeLabel != null ||
		publicRating != null ||
		difficulty === 1 ||
		difficulty === 2 ||
		liked ||
		budget != null ||
		revenue != null ||
		roi != null) && (
		<div className={styles.secondary_facts}>
			{(media.releaseDate != null ||
				runtimeLabel != null ||
				publicRating != null ||
				difficulty === 1 ||
				difficulty === 2 ||
				liked) && (
				<div className={styles.fact_group}>
					<dl className={styles.fact_group_list}>
						{media.releaseDate != null && (
							<Fact
								label={dict.mediaDetail.facts.releaseDate}
								value={media.releaseDate.getFullYear()}
							/>
						)}
						{runtimeLabel != null && (
							<Fact
								label={dict.mediaDetail.facts.runtime}
								value={runtimeLabel}
							/>
						)}
						{publicRating != null && (
							<Fact
								label={dict.mediaDetail.facts.rating}
								value={
									<span className={styles.public_rating}>
										{publicRating.toFixed(1)}
										<StarIcon style={{ color: "var(--link)" }} />
									</span>
								}
							/>
						)}
						{(difficulty === 1 || difficulty === 2) && (
							<Fact
								label={dict.mediaDetail.facts.difficulty}
								value={
									<Tip
										id="difficulty"
										text={dict.tips.difficulty}
										items={[
											{
												name: dict.tips.difficultyLevels.none,
												description: dict.tips.difficultyLevels.noneDescription,
											},
											{
												name: dict.mediaDetail.medium,
												description:
													dict.tips.difficultyLevels.mediumDescription,
											},
											{
												name: dict.mediaDetail.hard,
												description: dict.tips.difficultyLevels.hardDescription,
											},
										]}
										after="watched">
										<Tooltip
											content={
												difficulty === 1
													? dict.mediaDetail.mediumDifficulty
													: dict.mediaDetail.hardDifficulty
											}>
											<span className={styles.difficulty}>
												<span
													className={`${styles.difficulty_dot} ${difficulty === 1 ? styles.difficulty_dot_medium : styles.difficulty_dot_hard}`}
												/>
												{difficulty === 1
													? dict.mediaDetail.medium
													: dict.mediaDetail.hard}
											</span>
										</Tooltip>
									</Tip>
								}
							/>
						)}
						{liked && (
							<div className={styles.fact}>
								<dd className={styles.fact_value}>
									<span className={styles.liked}>
										<HeartIcon size={12} />
										{dict.mediaDetail.facts.liked}
									</span>
								</dd>
							</div>
						)}
					</dl>
				</div>
			)}
			{(budget != null || revenue != null || roi != null) && (
				<div className={`${styles.fact_group} ${styles.financials}`}>
					<dl className={styles.fact_group_list}>
						{budget != null && (
							<Fact
								label={dict.mediaDetail.facts.budget}
								value={formatCurrency(budget, locale)}
							/>
						)}
						{revenue != null && (
							<Fact
								label={dict.mediaDetail.facts.revenue}
								value={formatCurrency(revenue, locale)}
							/>
						)}
						{roi != null && (
							<Fact
								label={dict.mediaDetail.facts.return}
								value={
									<Tooltip content={dict.mediaDetail.returnOnInvestment}>
										<span className={roi >= 0 ? styles.profit : styles.loss}>
											{returnFormatter(locale).format(roi)}x
										</span>
									</Tooltip>
								}
							/>
						)}
					</dl>
				</div>
			)}
		</div>
	);
	// Beside the review, or under the poster in the new layout.
	const factsColumn = (
		<div className={styles.facts_col}>
			{secondaryFacts}
			<LayoutToggle isNew={isNewLayout} />
		</div>
	);

	return (
		<div className={styles.page}>
			{reviewJsonLd && (
				<script
					type="application/ld+json"
					// Escapes "</" so a "</script>" inside the review body can't close this tag early.
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-serialized, escaped below
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(reviewJsonLd).replace(/<\//g, "<\\/"),
					}}
				/>
			)}
			<div className={styles.wrapper}>
				{raw.isDeleted && (
					<div className={styles.deleted_banner}>
						{dict.mediaDetail.deletedBanner}
					</div>
				)}
				{media.bannerSrc && (
					<div className={styles.banner_wrapper}>
						<BannerEditTrigger
							media={media}
							bannerSrc={media.bannerSrc}
							bannerClassName={styles.banner}
							visualClassName={styles.banner_visual}
							imageClassName={styles.banner_image}
							backdropClassName={styles.banner_backdrop}
							grainOpacity={BANNER_GRAIN_OPACITY}
						/>
					</div>
				)}
				{media.bannerSrc && <div className={styles.banner_spacer} />}
				{!media.bannerSrc && <div className={styles.no_banner_spacer} />}

				<div className={styles.details_wrapper}>
					<div
						className={`${styles.header} ${isNewLayout ? styles.header_new : ""}`}>
						<div className={styles.poster_column}>
							<BackButton className={styles.back_button} />
							<div className={styles.poster}>
								<PosterEditTrigger
									media={media}
									ratio={posterRatioFor(media.type)}
								/>
								<Suspense fallback={null}>
									<AddToListButtonSection
										mediaId={media.id}
										className={styles.list_button_float}
									/>
								</Suspense>
							</div>
							<div className={styles.controls_bar}>
								{session?.user ? (
									<>
										<Suspense fallback={null}>
											<AddToWatchlistButtonSection
												mediaId={media.id}
												userId={session.user.id}
											/>
										</Suspense>
										<Suspense fallback={null}>
											<WatchedButtonSection
												mediaId={media.id}
												type={media.type}
												userId={session.user.id}
											/>
										</Suspense>
									</>
								) : (
									<SignedOutMediaActions mediaId={media.id} dict={dict} />
								)}
								{media.sourceUrl && (
									<a
										href={media.sourceUrl}
										target="_blank"
										rel="noopener noreferrer"
										className={styles.source_link_button}
										title={dict.mediaDetail.openOriginalSource}
										aria-label={dict.mediaDetail.openOriginalSource}>
										<ExternalLink size={16} />
									</a>
								)}
							</div>
							{isNewLayout && factsColumn}
						</div>
						<div className={styles.header_info}>
							<div className={styles.title_row}>
								<div className={styles.title_group}>
									<MediaTitle
										title={media.title}
										titleFr={media.titleFr}
										className={styles.title}
									/>
									<Suspense fallback={null}>
										<MediaDirectorCredit mediaId={media.id} type={media.type} />
									</Suspense>
								</div>
							</div>
							{tagline && <p className={styles.tagline}>{tagline}</p>}
							{media.alternateTitle && (
								<div className={styles.alt_title}>{media.alternateTitle}</div>
							)}
						</div>

						{!isNewLayout && factsColumn}

						<div className={styles.review_col}>
							<OverviewLeadProvider
								lead={overviewInReview ? trailerCard : null}>
								<ReviewBodyEditTrigger
									media={media}
									overview={overview}
									isUpcoming={isUpcoming}
								/>
							</OverviewLeadProvider>
						</div>

						<MediaEditButton media={media} className={styles.edit_button} />
					</div>

					<MediaDetailHeaderMobile
						media={media}
						dict={dict}
						session={session}
						hasReviewText={!!reviewText}
						overview={overview}
						trailerKey={trailerKey}
						trailerTitle={trailerTitle}
						runtimeLabel={runtimeLabel}
						isUpcoming={isUpcoming}
					/>

					<section className={`${styles.section} ${styles.details_section}`}>
						<h2 className={styles.section_title}>
							{dict.mediaDetail.detailsHeading}
						</h2>
						{overviewRowOnDesktop && (
							<div className={`${styles.overview_row} ${styles.desktop_only}`}>
								{trailerCard}
								{overview && (
									<MediaOverview
										overview={overview}
										className={styles.overview_details}
									/>
								)}
							</div>
						)}

						<MediaTypeFacts media={media} dict={dict} />

						<Suspense fallback={null}>
							<MediaCreditsDetails mediaId={media.id} type={media.type} />
						</Suspense>
					</section>

					{/* Any type can be in a manual collection; renders nothing when this title isn't. */}
					<Suspense fallback={null}>
						<MediaCollectionSection mediaId={media.id} />
					</Suspense>

					<Suspense fallback={null}>
						<MediaSimilarSection mediaId={media.id} />
					</Suspense>

					<section className={styles.section}>
						<h2 className={styles.section_title}>
							{dict.mediaDetail.changeLogHeading}
						</h2>
						<Suspense fallback={null}>
							<MediaChangeLogSection
								mediaId={media.id}
								type={raw.type}
								review={raw.review}
							/>
						</Suspense>
					</section>
				</div>
			</div>

			<MediaPublishButton mediaId={media.id} />
		</div>
	);
}
