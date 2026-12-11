import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/client";

// A collection only exists through its members, so drop any of these left with none.
export async function deleteEmptyCollections(
	collectionIds: Iterable<number | null | undefined>,
	client: Prisma.TransactionClient | typeof db = db,
) {
	const ids = [...new Set(collectionIds)].filter(
		(id): id is number => id != null,
	);
	if (ids.length === 0) return;
	await client.collection.deleteMany({
		where: { id: { in: ids }, media: { none: {} } },
	});
}
