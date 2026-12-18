import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { Link } from "@/components/ui/link";
import { Eye, LayoutGrid, MailPlus } from "lucide-react";
import { db } from "@/server/db/client";
import { getRecommendationTarget } from "@/components/lists/list-actions";
import { ListPreviewCard } from "@/components/lists/list-preview-card/list-preview-card";
import { MediaPoster } from "@/components/media/primitives/poster";
import { WatchlistIcon } from "@/components/icons/watchlist-icon";
import { toPosterSrc } from "@/server/resolvers/asset-paths";
import { displayName } from "@/lib/display-name";
import { getLocale } from "@/lib/i18n/get-locale";
import { LANGUAGE_OPTIONS } from "@/lib/languages";
import { InlineChevron } from "@/components/ui/inline-chevron";
import styles from "./user-overview.module.sass";

// Admin-only, so English like the rest of the admin UI.
const DateFormatter = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
});

const MAX_VISIBLE_LISTS = 4;
const MAX_POSTERS = 8;

const POSTER_MEDIA_SELECT = {
	select: { id: true, title: true, posterPath: true, isDeleted: true },
} as const;

type PosterMedia = {
	id: number;
	title: string;
	posterPath: string | null;
	isDeleted: boolean;
};

function PosterRow({ media, total }: { media: PosterMedia[]; total: number }) {
	const live = media.filter((m) => !m.isDeleted);
	return (
		<div className={styles.poster_row}>
			{live.map((m) => (
				<div key={m.id} className={styles.poster}>
					<MediaPoster
						src={toPosterSrc(m.id, m.posterPath)}
						title={m.title}
						mediaId={m.id}
						fade={false}
					/>
				</div>
			))}
			{total > live.length && (
				<span className={styles.more}>+{total - live.length} more</span>
			)}
		</div>
	);
}

// Admin's landing page for a specific user: account details, what they've asked for,
// what they want to watch and have seen, and the lists curated for them.
export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: string }>;
}): Promise<Metadata> {
	const session = await auth();
	if (session?.user?.role !== "ADMIN") return {};
	const target = await getRecommendationTarget((await params).id);
	return target ? { title: displayName(target) } : {};
}

export default async function AdminUserOverviewPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const session = await auth();
	if (session?.user?.role !== "ADMIN") notFound();

	const { id } = await params;
	const [user, locale] = await Promise.all([
		db.user.findUnique({
			where: { id },
			select: {
				id: true,
				username: true,
				name: true,
				email: true,
				image: true,
				createDate: true,
				preferredLanguage: true,
				newsletterOptIn: true,
				listAddEmailOptIn: true,
				digestSentAt: true,
				passwordHash: true,
				accounts: { select: { provider: true } },
				_count: { select: { watchlistItems: true, watchedItems: true } },
			},
		}),
		getLocale(),
	]);
	if (!user) notFound();

	const [lists, requests, watchlist, seen] = await Promise.all([
		db.list.findMany({
			where: { targetUserId: id },
			include: { _count: { select: { items: true } } },
			orderBy: { createDate: "desc" },
			take: MAX_VISIBLE_LISTS,
		}),
		db.recommendationRequest.findMany({
			where: { userId: id },
			orderBy: { createdAt: "desc" },
		}),
		db.watchlistItem.findMany({
			where: { userId: id },
			orderBy: { addedAt: "desc" },
			take: MAX_POSTERS,
			select: { media: POSTER_MEDIA_SELECT },
		}),
		db.watchedItem.findMany({
			where: { userId: id },
			orderBy: { watchedAt: "desc" },
			take: MAX_POSTERS,
			select: { media: POSTER_MEDIA_SELECT },
		}),
	]);

	const heading = displayName(user);
	const signIn = [
		...user.accounts.map((a) =>
			a.provider === "google" ? "Google" : a.provider,
		),
		...(user.passwordHash ? ["password"] : []),
	];
	const language =
		LANGUAGE_OPTIONS.find((l) => l.value === user.preferredLanguage)?.label ??
		user.preferredLanguage;

	return (
		<div className={styles.wrapper}>
			<div className={styles.header}>
				{user.image ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img src={user.image} alt="" className={styles.avatar} />
				) : (
					<div className={styles.avatar_placeholder} />
				)}
				<div className={styles.identity}>
					<h1 className={styles.name}>{heading}</h1>
					{heading !== user.email && user.email && (
						<p className={styles.email}>{user.email}</p>
					)}
				</div>
			</div>

			<dl className={styles.facts}>
				<div>
					<dt>Joined</dt>
					<dd>{DateFormatter.format(user.createDate)}</dd>
				</div>
				<div>
					<dt>Language</dt>
					<dd>{language}</dd>
				</div>
				<div>
					<dt>Signs in with</dt>
					<dd>{signIn.join(", ") || "—"}</dd>
				</div>
				<div>
					<dt>Weekly digest</dt>
					<dd>
						{user.newsletterOptIn ? "On" : "Off"}
						{user.digestSentAt &&
							` · last got it ${DateFormatter.format(user.digestSentAt)}`}
					</dd>
				</div>
				<div>
					<dt>Recommendation emails</dt>
					<dd>{user.listAddEmailOptIn ? "On" : "Off"}</dd>
				</div>
			</dl>

			<section className={styles.section}>
				<h2 className={styles.section_title}>
					<MailPlus size={18} className={styles.section_icon} />
					Requests ({requests.length})
				</h2>
				{requests.length === 0 ? (
					<p className={styles.empty}>No requests yet.</p>
				) : (
					<ul className={styles.requests}>
						{requests.map((request) => (
							<li key={request.id} className={styles.request}>
								<div className={styles.request_header}>
									<span className={styles.request_status}>
										{request.status.toLowerCase()}
									</span>
									<span className={styles.request_date}>
										{DateFormatter.format(request.createdAt)}
									</span>
									{request.fulfilledListId && (
										<Link href={`/lists/${request.fulfilledListId}`}>
											{request.status === "PENDING"
												? "List in progress"
												: "View list"}
										</Link>
									)}
								</div>
								<p className={styles.request_message}>{request.message}</p>
								{request.responseNote && (
									<p className={styles.request_note}>
										Your note: {request.responseNote}
									</p>
								)}
							</li>
						))}
					</ul>
				)}
				{requests.some((r) => r.status === "PENDING") && (
					<Link href="/admin/recommendation-requests">
						Handle pending requests
						<InlineChevron />
					</Link>
				)}
			</section>

			<section className={styles.section}>
				<h2 className={styles.section_title}>
					<WatchlistIcon size={18} className={styles.section_icon} />
					Watchlist ({user._count.watchlistItems})
				</h2>
				{watchlist.length === 0 ? (
					<p className={styles.empty}>Nothing on their watchlist.</p>
				) : (
					<PosterRow
						media={watchlist.map((w) => w.media)}
						total={user._count.watchlistItems}
					/>
				)}
			</section>

			<section className={styles.section}>
				<h2 className={styles.section_title}>
					<Eye size={18} className={styles.section_icon} />
					Seen ({user._count.watchedItems})
				</h2>
				{seen.length === 0 ? (
					<p className={styles.empty}>Nothing marked as seen.</p>
				) : (
					<PosterRow
						media={seen.map((w) => w.media)}
						total={user._count.watchedItems}
					/>
				)}
			</section>

			<Link href={`/admin/users/${id}/lists`} className={styles.lists}>
				<h2 className={styles.section_title}>
					<LayoutGrid size={18} className={styles.section_icon} />
					Recommendations
				</h2>
				{lists.length === 0 ? (
					<p className={styles.empty}>Nothing recommended to this user yet.</p>
				) : (
					<div className={styles.lists_stack}>
						{lists.map((list) => (
							<ListPreviewCard
								key={list.id}
								id={list.id}
								title={
									locale === "fr" ? (list.titleFr ?? list.title) : list.title
								}
								description={
									locale === "fr"
										? (list.descriptionFr ?? list.description)
										: list.description
								}
								thumbnail={list.thumbnail}
								itemCount={list._count.items}
								linked={false}
							/>
						))}
					</div>
				)}
			</Link>
		</div>
	);
}
