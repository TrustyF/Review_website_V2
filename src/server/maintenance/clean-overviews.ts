import { MediaType } from "@prisma/client";
import { db } from "@/server/db/client";
import { cleanSavedOverview } from "@/server/lib/clean-overview";

// One-off cleanup for overviews saved before imports cleaned them. Lists every change;
// saves only with --apply. Safe to re-run.
async function main() {
	const apply = process.argv.includes("--apply");
	const media = await db.media.findMany({
		where: { type: { in: [MediaType.BOOK, MediaType.MANGA, MediaType.COMIC] } },
		select: {
			id: true,
			type: true,
			title: true,
			overview: true,
			overviewFr: true,
		},
		orderBy: [{ type: "asc" }, { id: "asc" }],
	});

	let changed = 0;
	let skipped = 0;
	for (const item of media) {
		for (const field of ["overview", "overviewFr"] as const) {
			const before = item[field];
			if (!before) continue;
			const after = cleanSavedOverview(item.type, before);
			if (after === before) continue;

			changed++;
			console.log(`\n=== ${item.type} ${item.id} ${item.title} (${field})`);
			console.log(`--- before\n${before}`);
			console.log(`--- after\n${after ?? "(removed: no synopsis in it)"}`);

			if (!apply) continue;
			// Matching the old text skips anything edited since it was read.
			const { count } = await db.media.updateMany({
				where: { id: item.id, [field]: before },
				data: { [field]: after },
			});
			if (count === 0) skipped++;
		}
	}

	console.log(
		apply
			? `\nCleaned ${changed - skipped} overviews, skipped ${skipped} edited meanwhile.`
			: `\n${changed} overviews would change. Nothing saved; re-run with --apply to save.`,
	);
}

main()
	.catch((e) => {
		console.error(e);
		process.exit(1);
	})
	.finally(async () => {
		await db.$disconnect();
	});
