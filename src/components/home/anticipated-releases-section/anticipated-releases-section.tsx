import Image from "next/image";
import { Popcorn } from "lucide-react";
import { MediaRecord } from "@/components/media/types";
import {
	formatReleaseDate,
	formatTimeUntilRelease,
} from "@/components/media/primitives/release-date";
import { Link } from "@/components/ui/link";
import { getDictionary, type Dictionary } from "@/lib/i18n/get-dictionary";
import { getLocale, type Locale } from "@/lib/i18n/get-locale";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import sectionStyles from "@/components/home/home-section.module.sass";
import styles from "./anticipated-releases-section.module.sass";

const DAY_MS = 24 * 60 * 60 * 1000;

type Props = {
	items: MediaRecord[];
};

function countdownOf(
	date: Date | null,
	dict: Dictionary,
	locale: Locale,
): { label: string; out: boolean } | null {
	if (!date) return null;
	const days = Math.ceil((date.getTime() - Date.now()) / DAY_MS);
	if (days <= 0) return { label: dict.home.countdown.outNow, out: true };
	if (days === 1) return { label: dict.home.countdown.tomorrow, out: false };
	const until = formatTimeUntilRelease(date, locale);
	return until ? { label: dict.home.countdown.in(until), out: false } : null;
}

// Wide banner tiles with a countdown chip, so this row doesn't read like the poster rows around it.
export async function AnticipatedReleasesSection({ items }: Props) {
	if (items.length === 0) return null;
	const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);

	return (
		<section className={sectionStyles.wrapper}>
			<HomeSectionHeader
				icon={Popcorn}
				title={dict.home.anticipatedReleases}
				subtitle={dict.home.subtitles.anticipatedReleases}
			/>
			<div className={`${sectionStyles.body} ${styles.grid}`}>
				{items.map((media) => {
					const countdown = countdownOf(media.releaseDate, dict, locale);
					const title =
						locale === "fr" ? (media.titleFr ?? media.title) : media.title;
					return (
						<Link
							key={media.id}
							href={`/media/${media.id}`}
							className={styles.tile}>
							<div className={styles.media}>
								<Image
									src={media.posterSrc}
									alt=""
									width={200}
									height={300}
									className={styles.poster}
								/>
								<div className={styles.banner}>
									<Image
										src={media.bannerSrc ?? media.posterSrc}
										alt=""
										fill
										sizes="(max-width: 830px) 75vw, 320px"
										// No banner: the poster doubles as a blurred backdrop for itself.
										className={`${styles.art} ${media.bannerSrc ? "" : styles.art_blurred}`}
										style={{
											objectPosition: media.bannerSrc
												? `50% ${media.bannerFocusY}%`
												: "50% 20%",
										}}
									/>
									{countdown && (
										<span
											className={`${styles.countdown} ${countdown.out ? styles.countdown_out : ""}`}>
											{countdown.label}
										</span>
									)}
								</div>
							</div>
							<span className={styles.title}>{title}</span>
							<span className={styles.date}>
								{formatReleaseDate(media.releaseDate, locale)}
							</span>
						</Link>
					);
				})}
			</div>
		</section>
	);
}
