"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
	ListForm,
	ListFormValues,
} from "@/components/lists/list-form/list-form";
import { deleteList, updateList } from "@/components/lists/list-actions";
import styles from "./edit-list-form.module.sass";
import { Clickable } from "@/components/ui/clickable";
import { confirmDialog } from "@/components/ui/confirm-dialog/confirm-store";

type Props = {
	listId: number;
	initial: ListFormValues;
};

export function EditListForm({ listId, initial }: Props) {
	const router = useRouter();
	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	async function handleDelete() {
		if (
			!(await confirmDialog("Delete this list? This cannot be undone.", {
				confirmLabel: "Delete list",
				danger: true,
			}))
		)
			return;
		setIsDeleting(true);
		setDeleteError(null);
		try {
			await deleteList(listId);
			router.push("/lists");
		} catch {
			setDeleteError("Failed to delete. Try again.");
			setIsDeleting(false);
		}
	}

	return (
		<ListForm
			initial={initial}
			submitLabel="Save"
			onSubmit={async ({
				title,
				titleFr,
				description,
				descriptionFr,
				thumbnailUrl,
				sortMode,
				targetUserId,
			}) => {
				await updateList(listId, {
					title,
					titleFr: titleFr.trim() || null,
					description: description.trim() || null,
					descriptionFr: descriptionFr.trim() || null,
					thumbnailUrl: thumbnailUrl.trim() || null,
					sortMode,
					targetUserId,
				});
				router.push(`/lists/${listId}`);
			}}
			extra={
				<div className={styles.danger_zone}>
					<Clickable
						className={styles.delete_button}
						onClick={handleDelete}
						disabled={isDeleting}>
						{isDeleting ? "Deleting…" : "Delete list"}
					</Clickable>
					{deleteError && <div className={styles.error}>{deleteError}</div>}
				</div>
			}
		/>
	);
}
