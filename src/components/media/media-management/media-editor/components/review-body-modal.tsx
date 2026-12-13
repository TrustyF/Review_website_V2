"use client";
import { useEffect, useRef, useState } from "react";
import { useAsyncAction } from "@/lib/use-async-action";
import { useScrollLock } from "@/lib/use-scroll-lock";
import {
	suggestReviewCorrection,
	suggestReviewExpansion,
	suggestReviewTranslation,
} from "@/components/media/media-management/media-editor/review-ai-actions";
import {
	discardReviewDraft,
	getReviewDraft,
	saveReviewDraft,
} from "@/components/media/media-management/media-editor/media-editor-actions";
import {
	TRANSLATION_MODELS,
	type TranslationModelId,
} from "@/lib/claude-model";
import {
	ReviewBody,
	ReviewSpoilerProvider,
} from "@/components/media/media-cards/media-card/review-body";
import reviewStyles from "@/components/media/media-cards/media-card/review.module.sass";
import { Clickable } from "@/components/ui/clickable";
import { OptionPills } from "./option-pills";
import { ReviewDiff } from "./review-diff";
import { ReviewSyntaxHelp } from "./review-syntax-help";
import { ReviewTextColumn } from "./review-text-column";
import editorStyles from "../media-editor-modal.module.sass";
import styles from "./review-body-modal.module.sass";

const AUTOSAVE_DELAY_MS = 2000;

const TABS = [
	{ value: "en", label: "English" },
	{ value: "fr", label: "Français" },
	{ value: "syntax", label: "Formatting" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const TRANSLATION_MODEL_OPTIONS = TRANSLATION_MODELS.map(({ id, label }) => ({
	value: id,
	label,
}));

type Texts = { body: string; bodyFr: string };

type Props = {
	// The staged-or-published text; edits stay local until onDone.
	initialBody: string;
	initialBodyFr: string;
	// Stages the text for publishing in the parent editor.
	onDone: (body: string, bodyFr: string) => void;
	// Closes without staging — the text stays in the saved draft.
	onClose: () => void;
	// null when there's no review row yet (no saved rating) to hold a draft.
	draftMediaId: number | null;
	// Owns the reviews/images/<mediaId>/ dir pasted crops are copied into.
	mediaId: number;
};

// Its own modal, not inline, since the main modal's fixed-width columns had no room to show
// the body textarea and AI suggestion side by side.
export function ReviewBodyModal({
	initialBody,
	initialBodyFr,
	onDone,
	onClose,
	draftMediaId,
	mediaId,
}: Props) {
	const [activeTab, setActiveTab] = useState<Tab>("en");

	const [body, setBody] = useState(initialBody);
	const [bodyFr, setBodyFr] = useState(initialBodyFr);

	// Last text known to be in the DB draft (or the initial text when there's none) — autosave diffs against it.
	const [saved, setSaved] = useState<Texts>({
		body: initialBody,
		bodyFr: initialBodyFr,
	});
	const [draftLoaded, setDraftLoaded] = useState(draftMediaId === null);
	const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
	const [draftSaving, setDraftSaving] = useState(false);
	const [draftError, setDraftError] = useState<string | null>(null);
	// Serializes writes so an older autosave can't land after a newer one.
	const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));

	const isDirty = body !== saved.body || bodyFr !== saved.bodyFr;
	// Still possible after a failed load, so the modal can't trap you.
	const canClose = draftLoaded || draftError !== null;

	useEffect(() => {
		if (draftMediaId === null) return;
		let cancelled = false;
		getReviewDraft(draftMediaId)
			.then((draft) => {
				if (cancelled) return;
				if (draft) {
					setBody(draft.body);
					setBodyFr(draft.bodyFr);
					setSaved({ body: draft.body, bodyFr: draft.bodyFr });
					setDraftSavedAt(draft.updatedAt);
				}
				setDraftLoaded(true);
			})
			.catch(() => {
				if (!cancelled) setDraftError("Couldn't load the draft.");
			});
		return () => {
			cancelled = true;
		};
	}, [draftMediaId]);

	// Resolves false if the write failed.
	function saveDraftNow(): Promise<boolean> {
		if (draftMediaId === null || !draftLoaded || !isDirty) {
			return saveChainRef.current;
		}
		const mediaId = draftMediaId;
		const texts = { body, bodyFr };
		saveChainRef.current = saveChainRef.current.then(async () => {
			setDraftSaving(true);
			try {
				const at = await saveReviewDraft(mediaId, texts);
				setSaved(texts);
				setDraftSavedAt(at);
				setDraftError(null);
				return true;
			} catch {
				setDraftError("Couldn't save the draft.");
				return false;
			} finally {
				setDraftSaving(false);
			}
		});
		return saveChainRef.current;
	}

	// Debounced: each keystroke resets the timer.
	useEffect(() => {
		if (draftMediaId === null || !draftLoaded || !isDirty) return;
		const timer = setTimeout(saveDraftNow, AUTOSAVE_DELAY_MS);
		return () => clearTimeout(timer);
	});

	async function handleDiscardDraft() {
		if (draftMediaId === null) return;
		if (!window.confirm("Discard the draft and go back to the current text?")) {
			return;
		}
		try {
			await saveChainRef.current;
			await discardReviewDraft(draftMediaId);
			setBody(initialBody);
			setBodyFr(initialBodyFr);
			setSaved({ body: initialBody, bodyFr: initialBodyFr });
			setDraftSavedAt(null);
			setDraftError(null);
			setReplacedNotes(null);
		} catch {
			setDraftError("Couldn't discard the draft.");
		}
	}

	// Stays open if the draft write fails, so closing never loses text. Without a draft row
	// there's nowhere to keep the text, so it asks before dropping it.
	async function handleClose() {
		if (!canClose) return;
		if (draftMediaId === null) {
			if (isDirty && !window.confirm("Discard your changes to this text?")) {
				return;
			}
			onClose();
		} else if (await saveDraftNow()) onClose();
	}

	// Flushes first so the draft matches the staged text — saveReview then retires it on publish.
	async function handleDone() {
		if (!draftLoaded) return;
		await saveDraftNow();
		onDone(body, bodyFr);
	}

	// Escape closes (keeping the draft), Ctrl/Cmd+S saves the draft, Ctrl/Cmd+Enter is Done.
	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			// Already handled, e.g. Enter on a focused button.
			if (e.defaultPrevented) return;
			const withCtrl = e.ctrlKey || e.metaKey;
			if (e.key === "Escape") handleClose();
			else if (withCtrl && e.key.toLowerCase() === "s") saveDraftNow();
			else if (withCtrl && e.key === "Enter") handleDone();
			else return;
			e.preventDefault();
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	});

	function draftStatus(): string {
		if (draftMediaId === null) return "Save a rating first to keep drafts.";
		if (!draftLoaded) return draftError ?? "Loading draft…";
		if (draftError) return draftError;
		if (draftSaving) return "Saving draft…";
		if (isDirty) return "Unsaved changes";
		if (draftSavedAt) {
			return `Draft saved ${draftSavedAt.toLocaleString(undefined, {
				dateStyle: "short",
				timeStyle: "short",
			})}`;
		}
		return "No draft";
	}

	const [suggestion, setSuggestion] = useState<string | null>(null);
	const suggest = useAsyncAction();

	const expand = useAsyncAction();
	const [expansion, setExpansion] = useState<{
		text: string;
		costUsd: number;
	} | null>(null);
	// The notes an expansion replaced, kept because autosave overwrites them in the draft.
	const [replacedNotes, setReplacedNotes] = useState<{
		notes: string;
		text: string;
	} | null>(null);

	const translate = useAsyncAction();
	const [translateModel, setTranslateModel] = useState<TranslationModelId>(
		TRANSLATION_MODELS[0].id,
	);
	const [lastTranslation, setLastTranslation] = useState<{
		label: string;
		costUsd: number;
	} | null>(null);

	async function handleSuggest() {
		if (!body.trim()) return;
		expand.setError(null);
		await suggest.run(async () => {
			setSuggestion(await suggestReviewCorrection(body));
			setExpansion(null);
		}, "Failed to get a suggestion. Try again.");
	}

	async function handleExpand() {
		if (!body.trim()) return;
		suggest.setError(null);
		await expand.run(async () => {
			setExpansion(await suggestReviewExpansion(mediaId, body));
		}, "Failed to write it out. Try again.");
	}

	function handleUseExpansion() {
		if (!expansion) return;
		setReplacedNotes({ notes: body, text: expansion.text });
		setBody(expansion.text);
		setExpansion(null);
		// Compared against the notes, so it no longer applies.
		setSuggestion(null);
	}

	function handleRestoreNotes() {
		if (!replacedNotes) return;
		if (
			body !== replacedNotes.text &&
			!window.confirm("Go back to your notes and lose the edits since?")
		) {
			return;
		}
		setBody(replacedNotes.notes);
		setReplacedNotes(null);
		setSuggestion(null);
	}

	async function handleTranslate() {
		if (!body.trim()) return;
		await translate.run(async () => {
			const { text, costUsd } = await suggestReviewTranslation(
				body,
				translateModel,
			);
			setBodyFr(text);
			const label =
				TRANSLATION_MODELS.find((option) => option.id === translateModel)
					?.label ?? translateModel;
			setLastTranslation({ label, costUsd });
		}, "Failed to translate. Try again.");
	}

	const aiPending = suggest.pending || expand.pending;
	const aiError = expand.error ?? suggest.error;

	useScrollLock();

	return (
		<div
			className={styles.wrapper}
			role="dialog"
			aria-modal="true"
			aria-label="Review text">
			<div className={styles.header}>
				<h1 className={`${editorStyles.title} ${styles.heading}`}>
					Review text
				</h1>
				<OptionPills
					options={TABS}
					value={activeTab}
					onChange={(tab: Tab) => setActiveTab(tab)}
				/>
				<span
					className={`${editorStyles.save_status} ${styles.status}`}
					data-error={draftError !== null}
					role="status">
					{draftStatus()}
				</span>
				{draftMediaId !== null && (
					<>
						<Clickable
							className={editorStyles.close_button}
							disabled={!draftLoaded || draftSavedAt === null}
							onClick={handleDiscardDraft}>
							Discard draft
						</Clickable>
						<Clickable
							className={editorStyles.close_button}
							title="Save draft (Ctrl+S)"
							disabled={!draftLoaded || !isDirty || draftSaving}
							onClick={saveDraftNow}>
							Save draft
						</Clickable>
					</>
				)}
				<Clickable
					className={editorStyles.close_button}
					title={
						draftMediaId === null
							? "Close without keeping changes (Esc)"
							: "Close and keep this as an unpublished draft (Esc)"
					}
					disabled={!canClose}
					onClick={handleClose}>
					Close
				</Clickable>
				<Clickable
					className={editorStyles.save_button}
					title="Stage this text to go live with the editor's Save / Publish (Ctrl+Enter)"
					disabled={!draftLoaded}
					onClick={handleDone}>
					Done
				</Clickable>
			</div>

			{activeTab === "syntax" ? (
				<ReviewSyntaxHelp />
			) : activeTab === "en" ? (
				<div className={styles.columns}>
					<ReviewPreview text={body} />
					<ReviewTextColumn
						key="en"
						label="English text"
						text={body}
						setText={setBody}
						readOnly={!draftLoaded}
						mediaId={mediaId}
					/>
					<div className={styles.column}>
						<div className={styles.column_header}>
							<span className={editorStyles.label}>Suggestions</span>
							<div className={styles.column_actions}>
								<Clickable
									className={`${editorStyles.button} ${styles.column_action}`}
									title="Turn the notes in the English field into a full review, in the style of your published ones"
									disabled={aiPending || !draftLoaded || !body.trim()}
									onClick={handleExpand}>
									{expand.pending ? "Writing…" : "Write it out"}
								</Clickable>
								<Clickable
									className={`${editorStyles.button} ${styles.column_action}`}
									disabled={aiPending || !draftLoaded || !body.trim()}
									onClick={handleSuggest}>
									{suggest.pending ? "Checking…" : "Suggest corrections"}
								</Clickable>
							</div>
						</div>
						{expansion !== null ? (
							<div className={`${styles.box} ${styles.expansion}`}>
								{expansion.text}
							</div>
						) : suggestion !== null ? (
							<ReviewDiff
								before={body}
								after={suggestion}
								onApplyChange={setBody}
							/>
						) : (
							<div className={`${styles.box} ${styles.placeholder}`}>
								<span>
									Write it out expands your notes into a full review, in the
									style of your published ones.
								</span>
								<span>
									Suggest corrections shows grammar and wording fixes, compared
									against your text.
								</span>
							</div>
						)}
						<div className={styles.column_footer}>
							{aiError ? (
								<span className={editorStyles.error}>{aiError}</span>
							) : expansion !== null ? (
								<div className={styles.footer_row}>
									<Clickable
										className={styles.footer_action}
										onClick={handleUseExpansion}>
										Replace my notes with this
									</Clickable>
									<Clickable
										className={styles.footer_action}
										onClick={() => setExpansion(null)}>
										Dismiss
									</Clickable>
									<span>${expansion.costUsd.toFixed(4)}</span>
								</div>
							) : (
								<div className={styles.footer_row}>
									{suggestion !== null && (
										<span>Click a highlighted change to apply it</span>
									)}
									{replacedNotes && (
										<Clickable
											className={styles.footer_action}
											onClick={handleRestoreNotes}>
											Restore my notes
										</Clickable>
									)}
								</div>
							)}
						</div>
					</div>
				</div>
			) : (
				<div className={styles.columns}>
					<ReviewPreview text={bodyFr} />
					<ReviewTextColumn
						key="fr"
						label="French text"
						text={bodyFr}
						setText={setBodyFr}
						readOnly={!draftLoaded}
						mediaId={mediaId}
					/>
					<div className={styles.column}>
						<div className={styles.column_header}>
							<span className={editorStyles.label}>Translation</span>
							<Clickable
								className={`${editorStyles.button} ${styles.column_action}`}
								disabled={translate.pending || !draftLoaded || !body.trim()}
								onClick={handleTranslate}>
								{translate.pending ? "Translating…" : "Translate from English"}
							</Clickable>
						</div>
						<div className={`${styles.box} ${styles.placeholder}`}>
							<OptionPills
								options={TRANSLATION_MODEL_OPTIONS}
								value={translateModel}
								onChange={setTranslateModel}
								disabled={translate.pending}
							/>
							Translates the current English text with the model above and
							replaces everything in the French field. Edit it freely afterward.
						</div>
						<div className={styles.column_footer}>
							{translate.error ? (
								<span className={editorStyles.error}>{translate.error}</span>
							) : (
								lastTranslation &&
								!translate.pending &&
								`Last translation: ${lastTranslation.label}, $${lastTranslation.costUsd.toFixed(4)}`
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

// Live render of the text as it'll appear on the media page, same component and .body styling.
function ReviewPreview({ text }: { text: string }) {
	return (
		<div className={styles.column}>
			<div className={styles.column_header}>
				<span className={editorStyles.label}>Preview</span>
			</div>
			<div className={styles.box}>
				{text.trim() ? (
					<div className={reviewStyles.body}>
						<ReviewSpoilerProvider>
							<ReviewBody text={text} spoilerNotice />
						</ReviewSpoilerProvider>
					</div>
				) : (
					<span className={editorStyles.hint}>Nothing to preview yet.</span>
				)}
			</div>
			<div className={styles.column_footer} />
		</div>
	);
}
