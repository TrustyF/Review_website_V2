import { useState } from "react";
import { useRouter } from "next/navigation";
import {
	hardDeleteMedia,
	setMediaDeleted,
} from "@/components/media/media-management/media-editor/media-editor-actions";
import { Clickable } from "@/components/ui/clickable";
import { useAsyncAction } from "@/lib/use-async-action";
import editorStyles from "../media-editor-modal.module.sass";
import styles from "./danger-zone.module.sass";

type Props = {
	mediaId: number;
	title: string;
	isDeleted: boolean;
	onDeletedChange: (isDeleted: boolean) => void;
	onHardDeleted: () => void;
};

// Both deletes apply right away, independent of the draft.
export function DangerZone({
	mediaId,
	title,
	isDeleted,
	onDeletedChange,
	onHardDeleted,
}: Props) {
	const router = useRouter();
	const deletion = useAsyncAction();
	const [confirming, setConfirming] = useState(false);

	async function handleToggleDeleted() {
		await deletion.run(async () => {
			await setMediaDeleted(mediaId, !isDeleted);
			onDeletedChange(!isDeleted);
		}, "Failed to update. Try again.");
	}

	// Sends the browser home, since the open page might be the deleted title's own.
	async function handleHardDelete() {
		await deletion.run(
			async () => {
				await hardDeleteMedia(mediaId);
				onHardDeleted();
				router.push("/");
			},
			"Failed to delete. Try again.",
			{ stayPendingOnSuccess: true },
		);
	}

	return (
		<section className={editorStyles.section}>
			<h2 className={editorStyles.section_title}>Delete</h2>
			<span className={editorStyles.hint}>
				{confirming
					? `Permanently delete “${title}”? Its review, credits and change log go too, and this can't be undone.`
					: isDeleted
						? "Hidden from every list. Restore it to bring it back."
						: "Hiding takes it out of every list and can be undone."}
			</span>
			<div className={editorStyles.pills}>
				{confirming ? (
					<>
						<Clickable
							className={styles.danger_button}
							disabled={deletion.pending}
							onClick={handleHardDelete}>
							{deletion.pending ? "Deleting…" : "Yes, delete forever"}
						</Clickable>
						<Clickable
							className={styles.plain_button}
							disabled={deletion.pending}
							onClick={() => setConfirming(false)}>
							Cancel
						</Clickable>
					</>
				) : (
					<>
						<Clickable
							className={styles.plain_button}
							disabled={deletion.pending}
							onClick={handleToggleDeleted}>
							{isDeleted ? "Restore" : "Hide"}
						</Clickable>
						<Clickable
							className={styles.danger_button}
							disabled={deletion.pending}
							onClick={() => setConfirming(true)}>
							Delete permanently…
						</Clickable>
					</>
				)}
			</div>
			{deletion.error && (
				<span className={editorStyles.error}>{deletion.error}</span>
			)}
		</section>
	);
}
