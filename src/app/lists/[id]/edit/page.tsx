import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db/client";
import { EditListForm } from "@/components/lists/edit-list-form/edit-list-form";
import { PageHeader } from "@/components/ui/page-header/page-header";
import styles from "./edit-list.module.sass";

export const metadata: Metadata = { title: "Edit list" };

export default async function EditListPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const listId = Number(id);
	if (!Number.isFinite(listId)) notFound();

	const list = await db.list.findUnique({ where: { id: listId } });
	if (!list) notFound();

	return (
		<div className={styles.wrapper}>
			<PageHeader className={styles.header} title="Edit list" />
			<EditListForm
				listId={list.id}
				initial={{
					title: list.title,
					titleFr: list.titleFr ?? "",
					description: list.description ?? "",
					descriptionFr: list.descriptionFr ?? "",
					thumbnailUrl: list.thumbnail ?? "",
					sortMode: list.sortMode,
					targetUserId: list.targetUserId,
				}}
			/>
		</div>
	);
}
