import type { NotificationType } from "@prisma/client";
import { db } from "@/server/db/client";

// Server-only, not a "use server" action: it takes an arbitrary userId and has no auth check.
export async function createNotification(input: {
	type: NotificationType;
	userId: string;
	listId?: number;
	mediaId?: number;
}): Promise<void> {
	await db.notification.create({ data: { ...input, readAt: null } });
}
