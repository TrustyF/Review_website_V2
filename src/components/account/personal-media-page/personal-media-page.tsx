import { redirect } from "next/navigation";
import { Eye } from "lucide-react";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { toMediaRecord, type RawMediaRecord } from "@/components/media/types";
import { WatchlistIcon } from "@/components/icons/watchlist-icon";
import { PageHeader } from "@/components/ui/page-header/page-header";
import { loginHref } from "@/lib/auth/return-to";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import {
	PersonalMediaPageGrid,
	type PersonalMediaKind,
} from "./personal-media-page-grid";
import styles from "./personal-media-page.module.sass";

const MEDIA_INCLUDE = {
	media: {
		include: {
			movie: true,
			tvShow: true,
			manga: true,
			comic: true,
			game: true,
			book: true,
			review: true,
			mediaGenres: { include: { genre: true } },
		},
	},
} as const;

async function fetchRows(
	kind: PersonalMediaKind,
	userId: string,
): Promise<{ media: RawMediaRecord }[]> {
	return kind === "seen"
		? db.watchedItem.findMany({
				where: { userId },
				orderBy: { watchedAt: "desc" },
				include: MEDIA_INCLUDE,
			})
		: db.watchlistItem.findMany({
				where: { userId },
				orderBy: { addedAt: "desc" },
				include: MEDIA_INCLUDE,
			});
}

// The signed-in user's seen list or watchlist, newest first, re-sortable client-side.
export async function PersonalMediaPage({ kind }: { kind: PersonalMediaKind }) {
	const session = await auth();
	if (!session?.user)
		redirect(loginHref(kind === "seen" ? "/seen" : "/watchlist"));
	const [dict, rows] = await Promise.all([
		getDictionary(),
		fetchRows(kind, session.user.id),
	]);
	const media = rows
		.filter((row) => !row.media.isDeleted)
		.map((row) => toMediaRecord(row.media));
	const strings = kind === "seen" ? dict.seen : dict.watchlist;

	return (
		<div className={styles.wrapper}>
			<PageHeader
				className={styles.header}
				back={{ href: "/account", label: strings.backToAccount }}
				icon={kind === "seen" ? Eye : WatchlistIcon}
				title={strings.title}
			/>
			<PersonalMediaPageGrid kind={kind} media={media} />
		</div>
	);
}
