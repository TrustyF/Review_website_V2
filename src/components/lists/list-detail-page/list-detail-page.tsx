import { notFound, redirect } from "next/navigation";
import { loginHref } from "@/lib/auth/return-to";
import { auth } from "@/auth";
import { db } from "@/server/db/client";
import { toMediaRecord } from "@/components/media/types";
import { AddMediaToList } from "@/components/lists/add-media-to-list/add-media-to-list";
import { TierList } from "@/components/lists/tier-list/tier-list";
import { ListMediaView } from "@/components/lists/list-media-view/list-media-view";
import { AdminListLink } from "@/components/lists/admin-list-link/admin-list-link";
import { ListIdBadge } from "@/components/lists/list-id-badge/list-id-badge";
import { ListWatchedProgress } from "@/components/lists/list-watched-progress/list-watched-progress";
import { BackButton } from "@/components/ui/back-button/back-button";
import { MediaGridControls } from "@/components/media/media-grids/media-grid-controls/media-grid-controls";
import { MediaSelectionProvider } from "@/components/media/media-grids/media-selection/media-selection-context";
import { MediaSelectToggle } from "@/components/media/media-grids/media-selection/media-select-toggle";
import { MediaSelectionBar } from "@/components/media/media-grids/media-selection/media-selection-bar";
import { displayName } from "@/lib/display-name";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import styles from "./list-detail-page.module.sass";

type Props = {
	id: number;
};

// Server Component for /lists/[id]; media set comes from hand-curated ListItem membership, not a derived query.
export async function ListDetailPage({ id }: Props) {
	const list = await db.list.findUnique({
		where: { id },
		include: {
			targetUser: { select: { username: true, name: true, email: true } },
			items: {
				orderBy: { rank: "asc" },
				include: {
					media: {
						include: {
							movie: true,
							tvShow: true,
							manga: true,
							comic: true,
							game: true,
							book: true,
							review: true,
							// For MediaFilterPopover's genre filter (see tier-list.tsx).
							mediaGenres: { include: { genre: true } },
						},
					},
				},
			},
		},
	});
	if (!list) notFound();

	const [session, dict, locale] = await Promise.all([
		auth(),
		getDictionary(),
		getLocale(),
	]);
	const isAdmin = session?.user?.role === "ADMIN";
	// Falls back to English when untranslated, like Review.bodyFr.
	const title = locale === "fr" ? (list.titleFr ?? list.title) : list.title;
	const description =
		locale === "fr"
			? (list.descriptionFr ?? list.description)
			: list.description;

	// A recommendation list is only visible to its recipient and admins. Signed-out visitors
	// (e.g. from the email link) are sent to sign in; a signed-in non-recipient gets a 404.
	if (list.targetUserId) {
		if (!session?.user) redirect(loginHref(`/lists/${id}`));
		const isRecipient = session?.user?.id === list.targetUserId;
		if (!isRecipient && !isAdmin) notFound();
		// Empty = still being put together; the first item announces it to the recipient.
		if (!isAdmin && list.items.length === 0) notFound();
	}

	const liveItems = list.items.filter((item) => !item.media.isDeleted);
	const media = liveItems.map((item) => toMediaRecord(item.media));
	const tiers = new Map(liveItems.map((item) => [item.mediaId, item.tier]));

	// Read-only "already seen" badges: only meaningful to an admin browsing someone else's
	// recommendation list — the recipient already knows their own watched state.
	const seenMediaIds =
		list.targetUserId && isAdmin
			? new Set(
					(
						await db.watchedItem.findMany({
							where: { userId: list.targetUserId },
							select: { mediaId: true },
						})
					).map((item) => item.mediaId),
				)
			: undefined;

	return (
		<div className={styles.wrapper}>
			<BackButton />
			<div className={styles.header}>
				{list.thumbnail ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img src={list.thumbnail} alt="" className={styles.thumbnail} />
				) : (
					<div className={styles.thumbnail_placeholder}>{title.charAt(0)}</div>
				)}
				<div className={styles.header_info}>
					<div className={styles.title_row}>
						<h1>{title}</h1>
						<ListIdBadge listId={list.id} />
						{/* Admin-only: lets an admin browsing by id/link see at a glance who a recommendation list is for. */}
						{isAdmin && list.targetUser && (
							<span className={styles.recommendation_badge}>
								For {displayName(list.targetUser)}
							</span>
						)}
						<AdminListLink href={`/lists/${list.id}/edit`}>Edit</AdminListLink>
					</div>
					{description && <p className={styles.description}>{description}</p>}
				</div>
				<ListWatchedProgress
					mediaIds={media.map((item) => item.id)}
					className={styles.watched_progress}
				/>
				{/* Floats in the header's top-right corner (admin-only), so it adds no layout. */}
				<AddMediaToList
					listId={list.id}
					excludeMediaIds={media.map((item) => item.id)}
					seenMediaIds={seenMediaIds}
				/>
			</div>

			{media.length === 0 ? (
				<p className={styles.empty}>
					{isAdmin && list.targetUser && list.items.length === 0
						? `Hidden from ${displayName(list.targetUser)} until you add something — the first item notifies them.`
						: dict.lists.emptyMedia}
				</p>
			) : (
				<MediaSelectionProvider>
					<MediaGridControls>
						<MediaSelectToggle />
					</MediaGridControls>
					{list.sortMode === "RANKED" ? (
						<TierList
							listId={list.id}
							media={media}
							tiers={tiers}
							seenMediaIds={seenMediaIds}
						/>
					) : (
						<ListMediaView
							listId={list.id}
							media={media}
							sortMode={list.sortMode}
							seenMediaIds={seenMediaIds}
						/>
					)}
					<MediaSelectionBar
						visibleMedia={media.map(({ id, type }) => ({ id, type }))}
					/>
				</MediaSelectionProvider>
			)}
		</div>
	);
}
