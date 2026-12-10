"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import {
	AdminRecommendationRequest,
	dismissRecommendationRequest,
	linkRecommendationRequestToList,
	reopenRecommendationRequest,
} from "@/components/recommendations/recommendation-request-actions";
import { displayName } from "@/lib/display-name";
import { listDateFormatterFor } from "@/lib/format-list-date";
import { showError } from "@/components/ui/notice/notice-store";
import styles from "./recommendation-requests.module.sass";

// Admin-only, no i18n locale context — always English.
const DateFormatter = listDateFormatterFor("en");

type Tab = "PENDING" | "ALL";

const RESOLVED_LABEL: Record<AdminRecommendationRequest["status"], string> = {
	PENDING: "Pending",
	FULFILLED: "Fulfilled",
	DISMISSED: "Dismissed",
	CANCELLED: "Withdrawn by user",
};

export function RecommendationRequestsPanel({
	initialRequests,
}: {
	initialRequests: AdminRecommendationRequest[];
}) {
	const router = useRouter();
	const [requests, setRequests] = useState(initialRequests);
	const [tab, setTab] = useState<Tab>("PENDING");
	const [busyId, setBusyId] = useState<number | null>(null);
	// Row whose "dismiss with a note" editor is open, and its draft.
	const [dismissingId, setDismissingId] = useState<number | null>(null);
	const [note, setNote] = useState("");
	// Dismissed this visit: kept in the Pending tab so Undo stays in reach.
	const [justDismissed, setJustDismissed] = useState<Set<number>>(new Set());
	const [existingChoice, setExistingChoice] = useState<Record<number, string>>(
		{},
	);

	const visible = requests.filter(
		(r) => tab === "ALL" || r.status === "PENDING" || justDismissed.has(r.id),
	);
	const pendingCount = requests.filter((r) => r.status === "PENDING").length;

	function patch(id: number, changes: Partial<AdminRecommendationRequest>) {
		setRequests((prev) =>
			prev.map((r) => (r.id === id ? { ...r, ...changes } : r)),
		);
	}

	async function run(id: number, action: () => Promise<void>, failure: string) {
		setBusyId(id);
		try {
			await action();
		} catch {
			showError(failure);
		} finally {
			setBusyId(null);
		}
	}

	function handleDismiss(id: number) {
		void run(
			id,
			async () => {
				const trimmed = note.trim() || null;
				await dismissRecommendationRequest(id, trimmed);
				patch(id, { status: "DISMISSED", responseNote: trimmed });
				setJustDismissed((prev) => new Set(prev).add(id));
				setDismissingId(null);
				setNote("");
			},
			"Couldn't dismiss the request. Try again.",
		);
	}

	function handleReopen(request: AdminRecommendationRequest) {
		void run(
			request.id,
			async () => {
				const result = await reopenRecommendationRequest(request.id);
				if (result?.error === "otherPending") {
					showError(
						`${displayName(request.user)} has sent a newer request since — reopening would leave them with two.`,
					);
					return;
				}
				patch(request.id, { status: "PENDING", responseNote: null });
			},
			"Couldn't reopen the request. Try again.",
		);
	}

	function handleUseExisting(request: AdminRecommendationRequest) {
		const listId = Number(existingChoice[request.id]);
		if (!listId) return;
		void run(
			request.id,
			async () => {
				await linkRecommendationRequestToList(request.id, listId);
				// Straight to the list to add picks; the request page reloads fresh on return.
				router.push(`/lists/${listId}`);
			},
			"Couldn't link that list. Try again.",
		);
	}

	return (
		<div className={styles.panel}>
			<div className={styles.tabs}>
				<Clickable
					className={`${styles.tab} ${tab === "PENDING" ? styles.tab_active : ""}`}
					aria-pressed={tab === "PENDING"}
					onClick={() => setTab("PENDING")}>
					Pending ({pendingCount})
				</Clickable>
				<Clickable
					className={`${styles.tab} ${tab === "ALL" ? styles.tab_active : ""}`}
					aria-pressed={tab === "ALL"}
					onClick={() => setTab("ALL")}>
					All
				</Clickable>
			</div>

			{visible.length === 0 ? (
				<p className={styles.empty}>Nothing here.</p>
			) : (
				<ul className={styles.list}>
					{visible.map((request) => {
						const busy = busyId === request.id;
						const lists = request.user.recommendationLists;
						return (
							<li key={request.id} className={styles.row}>
								<div className={styles.row_header}>
									<Link
										href={`/admin/users/${request.user.id}`}
										className={styles.requester}>
										{displayName(request.user)}
									</Link>
									<span className={styles.date}>
										{DateFormatter.format(request.createdAt)}
									</span>
								</div>
								<p className={styles.message}>{request.message}</p>

								{request.status === "PENDING" && (
									<div className={styles.actions}>
										{/* A started list stays hidden from the user until it has an item. */}
										{request.fulfilledListId ? (
											<Link
												href={`/lists/${request.fulfilledListId}`}
												className={styles.create_list_link}>
												Continue list (sent once it has an item)
											</Link>
										) : (
											<>
												<Link
													href={`/admin/users/${request.user.id}/lists/new?requestId=${request.id}`}
													className={styles.create_list_link}>
													Create list for this user
												</Link>
												{lists.length > 0 && (
													<span className={styles.existing}>
														<select
															className={styles.existing_select}
															value={existingChoice[request.id] ?? ""}
															onChange={(e) =>
																setExistingChoice((prev) => ({
																	...prev,
																	[request.id]: e.target.value,
																}))
															}>
															<option value="">
																or use one of their lists…
															</option>
															{lists.map((list) => (
																<option key={list.id} value={list.id}>
																	{list.title}
																</option>
															))}
														</select>
														{existingChoice[request.id] && (
															<Clickable
																className={styles.create_list_link}
																disabled={busy}
																onClick={() => handleUseExisting(request)}>
																Use this list
															</Clickable>
														)}
													</span>
												)}
											</>
										)}
										{dismissingId !== request.id && (
											<Clickable
												className={styles.dismiss_button}
												disabled={busy}
												onClick={() => {
													setDismissingId(request.id);
													setNote("");
												}}>
												Dismiss…
											</Clickable>
										)}
									</div>
								)}

								{request.status === "PENDING" &&
									dismissingId === request.id && (
										<div className={styles.dismiss_editor}>
											<textarea
												className={styles.note_input}
												value={note}
												onChange={(e) => setNote(e.target.value)}
												placeholder={`Optional note to ${displayName(request.user)} — shown in their request history`}
												maxLength={1000}
												autoFocus
											/>
											<div className={styles.actions}>
												<Clickable
													className={styles.dismiss_button}
													disabled={busy}
													onClick={() => handleDismiss(request.id)}>
													{note.trim() ? "Dismiss with note" : "Dismiss"}
												</Clickable>
												<Clickable
													className={styles.cancel_button}
													onClick={() => setDismissingId(null)}>
													Cancel
												</Clickable>
											</div>
										</div>
									)}

								{request.status !== "PENDING" && (
									<div className={styles.resolved}>
										<span className={styles.status_label}>
											{RESOLVED_LABEL[request.status]}
											{request.status === "FULFILLED" &&
												request.fulfilledListId && (
													<>
														{" · "}
														<Link href={`/lists/${request.fulfilledListId}`}>
															View list
														</Link>
													</>
												)}
										</span>
										{request.status === "DISMISSED" && (
											<Clickable
												className={styles.cancel_button}
												disabled={busy}
												onClick={() => handleReopen(request)}>
												{justDismissed.has(request.id) ? "Undo" : "Reopen"}
											</Clickable>
										)}
									</div>
								)}
								{request.responseNote && (
									<p className={styles.note}>
										Your note: {request.responseNote}
									</p>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
