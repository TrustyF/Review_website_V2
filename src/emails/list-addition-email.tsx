import {
	Body,
	Container,
	Head,
	Html,
	Link,
	Preview,
	Row,
	Section,
	Tailwind,
	Text,
} from "@react-email/components";
import { EmailLogo } from "./components/email-logo";
import { MediaMiniCard } from "./components/media-mini-card";
import { EMAIL_TAILWIND_CONFIG } from "./theme";
import { EmailFonts } from "./theme-fonts";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { getDictionaryForLocale } from "@/lib/i18n/get-dictionary";

type ItemProps = {
	title: string;
	mediaUrl: string;
	posterSrc: string;
	rating: number | null;
};

export type ListAdditionGroup = {
	listId: number;
	title: string;
	listUrl: string;
	// The list itself was created in this batch, not just added to.
	isNew: boolean;
	items: ItemProps[];
	// Additions beyond `items` (capped to keep the email short).
	moreCount: number;
};

type Props = {
	dict: Dictionary;
	lists: ListAdditionGroup[];
	accountUrl: string;
	unsubscribeUrl: string;
};

// 5 × 110px cards fill the 552px content width.
const CARDS_PER_ROW = 5;

const LIST_TITLE_CLASS =
	"m-0 text-[13px] uppercase tracking-[0.03em] font-bold text-fg-3";

function chunk<T>(items: T[], size: number): T[][] {
	const rows: T[][] = [];
	for (let i = 0; i < items.length; i += size)
		rows.push(items.slice(i, i + size));
	return rows;
}

export function listAdditionSubject(
	dict: Dictionary,
	lists: ListAdditionGroup[],
): string {
	const t = dict.listAdditionEmail;
	const [only] = lists;
	if (lists.length !== 1 || !only) return t.subjectManyLists;
	return only.isNew
		? t.subjectNewList(only.title)
		: t.subjectOneList(only.title);
}

// Only used by `npm run email_dev`; the real send path always passes real props.
ListAdditionEmail.PreviewProps = {
	dict: getDictionaryForLocale("en"),
	lists: [
		{
			listId: 1,
			title: "Weekend picks",
			listUrl: "https://example.com/lists/1",
			isNew: true,
			items: [
				{
					title: "Oldboy",
					mediaUrl: "https://example.com/media/481",
					posterSrc:
						"https://image.tmdb.org/t/p/w342/pWDtjs568ZfOTMbURQBYuT4Qxka.jpg",
					rating: 9.5,
				},
				{
					title: "The Shining",
					mediaUrl: "https://example.com/media/304",
					posterSrc:
						"https://image.tmdb.org/t/p/w342/uAR0AWqhQL1hQa69UDEbb2rE5Wx.jpg",
					rating: 9,
				},
			],
			moreCount: 0,
		},
	],
	accountUrl: "https://example.com/account/settings",
	unsubscribeUrl: "https://example.com/api/unsubscribe",
} satisfies Props;

export default function ListAdditionEmail({
	dict,
	lists,
	accountUrl,
	unsubscribeUrl,
}: Props) {
	const t = dict.listAdditionEmail;
	const addedCount = lists.reduce(
		(sum, list) => sum + list.items.length + list.moreCount,
		0,
	);
	const intro = addedCount > 0 ? t.intro(addedCount) : t.introNewListOnly;

	return (
		<Tailwind config={EMAIL_TAILWIND_CONFIG}>
			<Html>
				<Head>
					<EmailFonts />
				</Head>
				<Preview>{intro}</Preview>
				<Body className="m-0 bg-bg-2 font-sans">
					<Container className="mx-auto w-full max-w-[600px] py-6">
						<Section className="bg-bg p-6">
							<EmailLogo />
							<Text className="m-0 mt-6 text-[15px] text-fg">{intro}</Text>

							{lists.map((list) => (
								<Section key={list.listId} className="mt-8">
									<Link href={list.listUrl} className="no-underline">
										<Text className={LIST_TITLE_CLASS}>
											{list.title}
											{list.isNew && (
												<span className="ml-2 rounded bg-brand px-1.5 py-0.5 text-[10px] text-brand-ink">
													{t.newListBadge}
												</span>
											)}
										</Text>
									</Link>
									{chunk(list.items, CARDS_PER_ROW).map((row) => (
										<Row
											key={row[0]?.mediaUrl}
											align="left"
											width="auto"
											className="mt-2">
											{row.map((item) => (
												<MediaMiniCard key={item.mediaUrl} {...item} />
											))}
										</Row>
									))}
									{list.moreCount > 0 && (
										<Link href={list.listUrl} className="no-underline">
											<Text className="m-0 mt-2 text-[13px] text-fg-3">
												{t.moreItems(list.moreCount)}
											</Text>
										</Link>
									)}
								</Section>
							))}
						</Section>

						<Section className="mt-6 text-center">
							<Text className="m-0 text-[11px] text-fg-3">
								{t.footer}{" "}
								<Link href={accountUrl} className="text-fg-3 underline">
									{dict.digest.manageSubscription}
								</Link>{" "}
								·{" "}
								<Link href={unsubscribeUrl} className="text-fg-3 underline">
									{dict.digest.unsubscribe}
								</Link>
							</Text>
						</Section>
					</Container>
				</Body>
			</Html>
		</Tailwind>
	);
}
