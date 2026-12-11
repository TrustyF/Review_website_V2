"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { InlineChevron } from "@/components/ui/inline-chevron";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import {
	cancelMyRecommendationRequest,
	createRecommendationRequest,
	MyRecommendationRequest,
	updateMyRecommendationRequest,
} from "@/components/recommendations/recommendation-request-actions";
import { MAX_REQUEST_MESSAGE_LENGTH } from "@/components/recommendations/recommendation-request-limits";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { listDateFormatterFor } from "@/lib/format-list-date";
import { showError } from "@/components/ui/notice/notice-store";
import styles from "./recommendation-request-page.module.sass";

function statusLabel(
	status: MyRecommendationRequest["status"],
	dict: Dictionary,
): string {
	switch (status) {
		case "PENDING":
			return dict.recommendationRequest.statusPending;
		case "FULFILLED":
			return dict.recommendationRequest.statusFulfilled;
		case "DISMISSED":
			return dict.recommendationRequest.statusDismissed;
		case "CANCELLED":
			return dict.recommendationRequest.statusCancelled;
	}
}

// Only shown near the limit, so it doesn't clutter normal-length messages.
function CharactersLeft({ length }: { length: number }) {
	const dict = useDictionary();
	const left = MAX_REQUEST_MESSAGE_LENGTH - length;
	if (left > 300) return null;
	return (
		<span className={styles.chars_left}>
			{dict.recommendationRequest.charactersLeft(left)}
		</span>
	);
}

export function RecommendationRequestPageClient({
	initialRequests,
}: {
	initialRequests: MyRecommendationRequest[];
}) {
	const dict = useDictionary();
	const router = useRouter();
	const locale = useLocale();
	const dateFormatter = listDateFormatterFor(locale);

	const [requests, setRequests] = useState(initialRequests);
	const [message, setMessage] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Pending request's edit draft (null = not editing) and withdraw confirm step.
	const [draft, setDraft] = useState<string | null>(null);
	const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
	const [isChanging, setIsChanging] = useState(false);

	const pending = requests.find((r) => r.status === "PENDING") ?? null;
	const history = requests.filter((r) => r !== pending);

	async function handleSubmit() {
		const trimmed = message.trim();
		if (!trimmed) return;
		setIsSubmitting(true);
		setError(null);
		try {
			const result = await createRecommendationRequest(trimmed);
			if ("error" in result) {
				// e.g. sent from another tab: swap the form for that request and say why.
				const { pending: existing } = result;
				setRequests((prev) => [
					existing,
					...prev.filter((r) => r.id !== existing.id),
				]);
				showError(dict.recommendationRequest.alreadyPendingFailed);
				setIsSubmitting(false);
				return;
			}
			setRequests((prev) => [result.created, ...prev]);
			setMessage("");
		} catch {
			setError(dict.recommendationRequest.submitFailed);
			setIsSubmitting(false);
			return;
		}
		setIsSubmitting(false);
	}

	// Shared by Save and Withdraw: both fail the same way if the admin got there first.
	async function changePending(
		action: () => Promise<{ error: "notPending" } | undefined>,
		onDone: () => void,
		failure: string,
	) {
		setIsChanging(true);
		try {
			const result = await action();
			if (result?.error === "notPending") {
				showError(dict.recommendationRequest.noLongerPending);
				setDraft(null);
				setConfirmingWithdraw(false);
				router.refresh();
				return;
			}
			onDone();
		} catch {
			showError(failure);
		} finally {
			setIsChanging(false);
		}
	}

	function handleSave(request: MyRecommendationRequest) {
		const trimmed = draft?.trim();
		if (!trimmed) return;
		void changePending(
			() => updateMyRecommendationRequest(request.id, trimmed),
			() => {
				setRequests((prev) =>
					prev.map((r) =>
						r.id === request.id ? { ...r, message: trimmed } : r,
					),
				);
				setDraft(null);
			},
			dict.recommendationRequest.editFailed,
		);
	}

	function handleWithdraw(request: MyRecommendationRequest) {
		void changePending(
			() => cancelMyRecommendationRequest(request.id),
			() => {
				setRequests((prev) =>
					prev.map((r) =>
						r.id === request.id ? { ...r, status: "CANCELLED" } : r,
					),
				);
				setConfirmingWithdraw(false);
			},
			dict.recommendationRequest.withdrawFailed,
		);
	}

	return (
		<>
			{pending ? (
				<div className={styles.pending_panel}>
					<p className={styles.pending_label}>
						{dict.account.askForRecommendationPending}
					</p>
					{draft === null ? (
						<p className={styles.pending_message}>{pending.message}</p>
					) : (
						<>
							<textarea
								className={styles.textarea}
								value={draft}
								onChange={(e) => setDraft(e.target.value)}
								aria-label={dict.recommendationRequest.messageLabel}
								maxLength={MAX_REQUEST_MESSAGE_LENGTH}
								autoFocus
							/>
							<CharactersLeft length={draft.length} />
						</>
					)}
					<div className={styles.pending_actions}>
						{draft !== null ? (
							<>
								<Clickable
									className={styles.small_button}
									disabled={isChanging || !draft.trim()}
									onClick={() => handleSave(pending)}>
									{isChanging
										? dict.recommendationRequest.saving
										: dict.common.save}
								</Clickable>
								<Clickable
									className={styles.text_button}
									onClick={() => setDraft(null)}>
									{dict.common.cancel}
								</Clickable>
							</>
						) : confirmingWithdraw ? (
							<>
								<span>{dict.recommendationRequest.withdrawConfirm}</span>
								<Clickable
									className={styles.small_button}
									disabled={isChanging}
									onClick={() => handleWithdraw(pending)}>
									{dict.recommendationRequest.withdrawConfirmYes}
								</Clickable>
								<Clickable
									className={styles.text_button}
									onClick={() => setConfirmingWithdraw(false)}>
									{dict.common.cancel}
								</Clickable>
							</>
						) : (
							<>
								<Clickable
									className={styles.small_button}
									onClick={() => setDraft(pending.message)}>
									{dict.recommendationRequest.edit}
								</Clickable>
								<Clickable
									className={styles.text_button}
									onClick={() => setConfirmingWithdraw(true)}>
									{dict.recommendationRequest.withdraw}
								</Clickable>
							</>
						)}
					</div>
				</div>
			) : (
				<div className={styles.form}>
					<textarea
						className={styles.textarea}
						value={message}
						onChange={(e) => setMessage(e.target.value)}
						// placeholder={dict.recommendationRequest.messagePlaceholder}
						aria-label={dict.recommendationRequest.messageLabel}
						maxLength={MAX_REQUEST_MESSAGE_LENGTH}
						autoFocus
					/>
					<CharactersLeft length={message.length} />
					{error && <div className={styles.error}>{error}</div>}
					<Clickable
						className={styles.submit_button}
						disabled={isSubmitting || !message.trim()}
						onClick={handleSubmit}>
						{isSubmitting
							? dict.recommendationRequest.submitting
							: dict.recommendationRequest.submit}
					</Clickable>
				</div>
			)}

			<h2 className={styles.history_title}>
				{dict.recommendationRequest.historyTitle}
			</h2>
			{history.length === 0 ? (
				<p className={styles.empty}>
					{dict.recommendationRequest.historyEmpty}
				</p>
			) : (
				<ul className={styles.history_list}>
					{history.map((request) => (
						<li key={request.id} className={styles.history_row}>
							<div className={styles.history_row_header}>
								<span className={styles.history_status}>
									{statusLabel(request.status, dict)}
								</span>
								<span className={styles.history_date}>
									{dateFormatter.format(request.createdAt)}
								</span>
							</div>
							<p className={styles.history_message}>{request.message}</p>
							{request.responseNote && (
								<p className={styles.history_reply}>
									<span className={styles.history_reply_label}>
										{dict.recommendationRequest.replyLabel}
									</span>
									{request.responseNote}
								</p>
							)}
							{/* A dismissed request can still point at a list started but never sent. */}
							{request.status === "FULFILLED" && request.fulfilledListId && (
								<Link
									href={`/lists/${request.fulfilledListId}`}
									className={styles.history_list_link}>
									{dict.recommendationRequest.viewList}
									<InlineChevron />
								</Link>
							)}
						</li>
					))}
				</ul>
			)}
		</>
	);
}
