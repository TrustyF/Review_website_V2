"use client";
import { useEffect, useState } from "react";
import styles from "./media-editor-modal.module.sass";
import { useReviewEditorStore } from "./review-editor-store";
import {
	MediaCardRecord,
	MediaRecord,
	PublicReview,
} from "@/components/media/types";
import { useWatchlist } from "@/components/watchlist/watchlist-context";
import { showError, showSuggestion } from "@/components/ui/notice/notice-store";
import { Clickable } from "@/components/ui/clickable";
import { Spinner } from "@/components/ui/spinner/spinner";
import { errorMessageOr, useAsyncAction } from "@/lib/use-async-action";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { parseYoutubeId } from "@/lib/youtube";
import { MEDIA_TYPE_LABEL_KEY } from "@/components/stats/stats-types";
import {
	finalizeMediaEditorSave,
	getMediaForEditor,
	saveMediaDetails,
	saveReview,
} from "@/components/media/media-management/media-editor/media-editor-actions";
import {
	updateMediaBanner,
	updateMediaPoster,
} from "@/components/media/media-management/media-editor/media-image-actions";
import type { MovieFormat } from "@prisma/client";
import { EnrichedAgo } from "@/components/media/primitives/enriched-ago";
import { ReviewBodyModal } from "./components/review-body-modal";
import { ReviewFields } from "./components/review-fields";
import { DetailsFields, type DetailsPatch } from "./components/details-fields";
import { TrailerField } from "./components/trailer-field";
import { ImageUrlField } from "./components/image-url-field";
import { PosterField } from "./components/poster-field";
import { PastedImage } from "./components/pasted-image";
import { DangerZone } from "./components/danger-zone";
import { isImageUrl } from "./components/image-url";
import { toDateInput } from "./components/date-input";
import { confirmDialog } from "@/components/ui/confirm-dialog/confirm-store";

// The draft holds whatever was pasted; only the video id is stored. Checked here too
// because production hides the server action's own error messages.
function toTrailerKey(input: string | null): string | null {
	if (!input?.trim()) return null;
	const key = parseYoutubeId(input);
	if (!key) throw new Error("That trailer isn't a YouTube link.");
	return key;
}

// null when the field was left empty, meaning "keep the current image".
function toImagePath(input: string, name: string): string | null {
	const url = input.trim();
	if (!url) return null;
	if (!isImageUrl(url)) throw new Error(`That ${name} URL isn't a link.`);
	return url;
}

// Comparable copy of what Save writes. Format, collection and deletion save themselves, so they're left out.
function savedFields(media: MediaRecord): string {
	const { review } = media;
	return JSON.stringify([
		media.title,
		media.overview,
		toDateInput(media.releaseDate),
		media.isAdult,
		media.publicRating,
		media.trailerKey,
		media.trailerKeyFr,
		review
			? [
					review.rating,
					review.liked,
					review.difficulty,
					review.body || null,
					review.bodyFr || null,
					toDateInput(review.createDate),
				]
			: null,
	]);
}

// Mounted once in the layout. The editor itself unmounts on close, which resets all its state.
export default function MediaEditorModal() {
	const media = useReviewEditorStore((s) => s.media);
	return media ? <MediaEditor key={media.id} media={media} /> : null;
}

function MediaEditor({ media }: { media: MediaCardRecord }) {
	const close = useReviewEditorStore((s) => s.close);
	const dict = useDictionary();
	const watchlist = useWatchlist();
	const save = useAsyncAction();
	const [loadError, setLoadError] = useState<string | null>(null);

	// The card's trimmed record is enough for the header and poster; the draft is the full row, fetched fresh.
	const [loaded, setLoaded] = useState<MediaRecord | null>(null);
	const [draft, setDraft] = useState<MediaRecord | null>(null);
	// Pasted image URLs, downloaded and stored only on Save.
	const [posterUrl, setPosterUrl] = useState("");
	const [bannerUrl, setBannerUrl] = useState("");
	// A poster chosen in the picker. Replaces posterUrl and vice versa, so the latest choice wins.
	const [pickedPoster, setPickedPoster] = useState<{
		path: string;
		previewSrc: string;
	} | null>(null);
	const [isBodyModalOpen, setIsBodyModalOpen] = useState(false);

	const isDirty =
		pickedPoster !== null ||
		Boolean(posterUrl.trim() || bannerUrl.trim()) ||
		(draft !== null &&
			loaded !== null &&
			savedFields(draft) !== savedFields(loaded));
	const canSave = draft !== null && isDirty && !save.pending;

	useEffect(() => {
		let cancelled = false;
		getMediaForEditor(media.id)
			.then((full) => {
				if (cancelled) return;
				if (full) {
					setLoaded(full);
					setDraft(full);
				} else setLoadError("This media no longer exists.");
			})
			.catch(() => {
				if (!cancelled) setLoadError("Couldn't load this media. Try again.");
			});
		return () => {
			cancelled = true;
		};
	}, [media.id]);

	useScrollLock();

	async function handleClose() {
		if (save.pending) return;
		if (
			isDirty &&
			!(await confirmDialog("Discard your unsaved changes?", {
				confirmLabel: "Discard",
				danger: true,
			}))
		)
			return;
		close();
	}

	// Ctrl/Cmd+S saves, Escape closes. The body modal sits on top and keeps its own keys.
	useEffect(() => {
		if (isBodyModalOpen) return;
		function handleKeyDown(e: KeyboardEvent) {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
				e.preventDefault();
				if (canSave) handleSave();
			} else if (e.key === "Escape" && !e.defaultPrevented) {
				handleClose();
			}
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	});

	async function handleSave() {
		if (!draft) return;
		// errorMessageOr surfaces saveReview's own message when that's what failed, rather than
		// a generic one that gives no clue which of the four requests rejected.
		await save.run(async () => {
			const trailerKey = toTrailerKey(draft.trailerKey);
			const trailerKeyFr = toTrailerKey(draft.trailerKeyFr);
			const posterPath = pickedPoster?.path ?? toImagePath(posterUrl, "poster");
			const bannerPath = toImagePath(bannerUrl, "banner");
			// All four skip revalidation to avoid 4x ISR writes; finalizeMediaEditorSave does it once.
			const options = { revalidate: false };
			await Promise.all([
				// Unset until patchReview's first call, so an untouched, never-rated media skips this.
				draft.review &&
					saveReview(
						draft.id,
						{
							rating: draft.review.rating,
							liked: draft.review.liked,
							difficulty: draft.review.difficulty,
							body: draft.review.body,
							bodyFr: draft.review.bodyFr,
							createDate: draft.review.createDate,
						},
						options,
					),
				saveMediaDetails(
					draft.id,
					{
						title: draft.title,
						overview: draft.overview,
						releaseDate: toDateInput(draft.releaseDate) || null,
						isAdult: draft.isAdult,
						publicRating: draft.publicRating,
						trailerKey,
						trailerKeyFr,
					},
					options,
				),
				posterPath && updateMediaPoster(draft.id, posterPath, options),
				bannerPath && updateMediaBanner(draft.id, bannerPath, options),
			]);
			await finalizeMediaEditorSave(draft.id, draft.type, {
				includeActivity: Boolean(draft.review),
			});
			close();
			suggestWatchlistRemoval(draft);
		}, errorMessageOr("Failed to save. Try again."));
	}

	// Rating something means you've watched it, so offer to take it off your own watchlist.
	function suggestWatchlistRemoval(saved: MediaRecord) {
		const rating = saved.review?.rating ?? null;
		if (rating === null || rating === (loaded?.review?.rating ?? null)) return;
		if (!watchlist.isInWatchlist(saved.id)) return;
		showSuggestion(`Rated. Remove “${saved.title}” from your watchlist?`, {
			label: "Remove",
			onClick: () => {
				watchlist
					.removeMany([saved.id])
					.catch(() => showError("Couldn't update your watchlist. Try again."));
			},
		});
	}

	// Fills in defaults for any review fields not yet edited, then applies the patch on top.
	function patchReview(patch: Partial<PublicReview>) {
		setDraft((prev) => {
			if (!prev) return prev;
			const review: PublicReview = {
				id: prev.review?.id ?? 0,
				mediaId: prev.id,
				rating: prev.review?.rating ?? null,
				initialRating: prev.review?.initialRating ?? null,
				liked: prev.review?.liked ?? false,
				difficulty: prev.review?.difficulty ?? null,
				body: prev.review?.body ?? null,
				bodyFr: prev.review?.bodyFr ?? null,
				featured: prev.review?.featured ?? false,
				featuredUntil: prev.review?.featuredUntil ?? null,
				inDigest: prev.review?.inDigest ?? false,
				reviewDate: prev.review?.reviewDate ?? null,
				createDate: prev.review?.createDate ?? new Date(),
				updateDate: prev.review?.updateDate ?? null,
				...patch,
			};
			return { ...prev, review };
		});
	}

	function patchDetails(patch: DetailsPatch) {
		setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
	}

	function stagePoster(path: string, previewSrc: string | null) {
		setPickedPoster(previewSrc === null ? null : { path, previewSrc });
		setPosterUrl(previewSrc === null ? path : "");
	}

	function changePosterUrl(url: string) {
		setPosterUrl(url);
		setPickedPoster(null);
	}

	// SHORT also flips the record's kind, since shorts are MOVIE rows with their own catalog.
	function applyFormat(format: MovieFormat) {
		setDraft((prev) =>
			prev && (prev.type === "MOVIE" || prev.type === "SHORT")
				? {
						...prev,
						type: format === "SHORT" ? "SHORT" : "MOVIE",
						movie: { ...prev.movie, format },
					}
				: prev,
		);
	}

	const shown = draft ?? media;
	const pastedPoster = isImageUrl(posterUrl) ? posterUrl.trim() : null;
	const pastedBanner = isImageUrl(bannerUrl) ? bannerUrl.trim() : null;
	const error = loadError ?? save.error;

	return (
		<div
			className={styles.wrapper}
			role="dialog"
			aria-modal="true"
			aria-label={`Edit ${shown.title}`}>
			<div className={styles.header}>
				<div className={styles.header_content}>
					<div className={styles.heading}>
						<h1 className={styles.title}>{shown.title || "Untitled"}</h1>
						<span className={styles.meta}>
							{[
								dict.nav.search.typeLabels[MEDIA_TYPE_LABEL_KEY[shown.type]],
								toDateInput(shown.releaseDate).slice(0, 4),
								draft?.isDeleted && "Hidden",
							]
								.filter(Boolean)
								.join(" · ")}
						</span>
					</div>
					<span
						className={styles.save_status}
						data-error={error !== null}
						role="status">
						{error ?? (isDirty && !save.pending ? "Unsaved changes" : null)}
					</span>
					<Clickable
						className={styles.close_button}
						disabled={save.pending}
						title="Close (Esc)"
						onClick={handleClose}>
						Close
					</Clickable>
					<Clickable
						className={styles.save_button}
						disabled={!canSave}
						title="Save (Ctrl+S)"
						onClick={handleSave}>
						{save.pending ? "Saving…" : "Save"}
					</Clickable>
				</div>
			</div>

			<div className={styles.body}>
				<div className={styles.poster_column}>
					<PosterField
						media={shown}
						pickedSrc={pickedPoster?.previewSrc ?? null}
						pastedSrc={pastedPoster}
						onStage={stagePoster}
						onUndo={() => changePosterUrl("")}
					/>
					{draft && (
						<EnrichedAgo
							lastEnrichedAt={draft.lastEnrichedAt}
							className={styles.enriched_ago}
						/>
					)}
				</div>

				<div className={styles.content_column}>
					{!draft && !loadError && <Spinner />}
					{draft && (
						<>
							<ReviewFields
								mediaId={draft.id}
								review={draft.review ?? null}
								onPatch={patchReview}
								onEditBody={() => setIsBodyModalOpen(true)}
							/>
							<DetailsFields
								draft={draft}
								onPatch={patchDetails}
								onFormatSaved={applyFormat}
							/>
							<section className={styles.section}>
								<h2 className={styles.section_title}>Images and trailers</h2>
								<div className={styles.columns}>
									<ImageUrlField
										label="Poster"
										value={posterUrl}
										onChange={changePosterUrl}
									/>
									<div className={styles.field}>
										<ImageUrlField
											label="Banner"
											value={bannerUrl}
											onChange={setBannerUrl}
										/>
										{pastedBanner ? (
											<PastedImage
												key={pastedBanner}
												src={pastedBanner}
												className={styles.preview}
											/>
										) : (
											draft.bannerSrc && (
												// eslint-disable-next-line @next/next/no-img-element
												<img
													src={draft.bannerSrc}
													alt=""
													className={styles.preview}
												/>
											)
										)}
									</div>
									<TrailerField
										label="Trailer"
										value={draft.trailerKey}
										onChange={(value) => patchDetails({ trailerKey: value })}
									/>
									<TrailerField
										label="Trailer (French)"
										value={draft.trailerKeyFr}
										onChange={(value) => patchDetails({ trailerKeyFr: value })}
									/>
								</div>
							</section>
							<DangerZone
								mediaId={draft.id}
								title={draft.title}
								isDeleted={draft.isDeleted}
								onDeletedChange={(isDeleted) =>
									setDraft((prev) => (prev ? { ...prev, isDeleted } : prev))
								}
								onHardDeleted={close}
							/>
						</>
					)}
				</div>
			</div>

			{isBodyModalOpen && draft && (
				<ReviewBodyModal
					initialBody={draft.review?.body ?? ""}
					initialBodyFr={draft.review?.bodyFr ?? ""}
					onDone={(body, bodyFr) => {
						patchReview({ body, bodyFr });
						setIsBodyModalOpen(false);
					}}
					onClose={() => setIsBodyModalOpen(false)}
					// patchReview leaves id at 0 until a rating is first saved — no row to hold a draft yet.
					draftMediaId={draft.review?.id ? draft.id : null}
					mediaId={draft.id}
				/>
			)}
		</div>
	);
}
