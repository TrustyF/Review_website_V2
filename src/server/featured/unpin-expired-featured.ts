import { db } from "@/server/db/client";

// Unfeatures reviews past their featuredUntil. Run before any read of Review.featured, so nothing needs a cron.
export async function unpinExpiredFeatured(): Promise<void> {
	await db.review.updateMany({
		where: { featured: true, featuredUntil: { lte: new Date() } },
		data: { featured: false, featuredUntil: null },
	});
}
