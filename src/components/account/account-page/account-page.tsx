import type { CSSProperties } from "react";
import { Settings } from "lucide-react";
import { Link } from "@/components/ui/link";
import { AvatarPicker } from "@/components/account/avatar-picker/avatar-picker";
import { SignOutButton } from "@/components/account/sign-out-button/sign-out-button";
import { MEDIA_TYPE_LABEL_KEY } from "@/components/stats/stats-types";
import { getAvatarGroups } from "@/server/avatars/avatar-catalog";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import type { AccountPageData } from "./account-data";
import { AccountMain, accountFigures } from "./account-sections";
import styles from "./account-page.module.sass";

// Profile column on the left (sticky), content on the right; under the counts,
// when you joined, your mix of media and your top genres.
export async function AccountPage({ data }: { data: AccountPageData }) {
	const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
	const joined = data.memberSince.toLocaleDateString(
		locale === "fr" ? "fr-FR" : "en-GB",
		{ month: "long", year: "numeric" },
	);
	const biggest = data.seenMix[0]?.count ?? 1;
	return (
		<div className={styles.wrapper}>
			<div className={styles.side}>
				<div className={styles.profile}>
					<AvatarPicker initialSrc={data.image} groups={getAvatarGroups()} />
					<div className={styles.identity}>
						<h1 className={styles.name}>{data.heading}</h1>
						{data.email && data.heading !== data.email && (
							<p className={styles.email}>{data.email}</p>
						)}
						<p className={styles.joined}>{dict.account.memberSince(joined)}</p>
					</div>
					<div className={styles.figures}>
						{accountFigures(data, dict).map((figure) => (
							<Link
								key={figure.href}
								href={figure.href}
								className={styles.figure}>
								<span className={styles.figure_value}>{figure.value}</span>
								<span className={styles.figure_label}>{figure.label}</span>
							</Link>
						))}
					</div>
					<div className={styles.links}>
						<Link href="/account/settings" className={styles.link}>
							<Settings size={16} />
							{dict.account.settingsTitle}
						</Link>
						<SignOutButton bare />
					</div>
				</div>

				{data.seenMix.length > 0 && (
					<div className={styles.taste}>
						<section className={styles.block}>
							<h2 className={styles.block_title}>{dict.account.yourMix}</h2>
							<ul className={styles.mix}>
								{data.seenMix.map(({ kind, count }) => (
									<li
										key={kind}
										className={styles.mix_row}
										style={{ "--share": count / biggest } as CSSProperties}>
										<span className={styles.mix_label}>
											{
												dict.stats.vsPublic.typePlurals[
													MEDIA_TYPE_LABEL_KEY[kind]
												]
											}
										</span>
										<span className={styles.mix_count}>{count}</span>
										<span className={styles.mix_bar} />
									</li>
								))}
							</ul>
						</section>
						{data.topGenres.length > 0 && (
							<section className={styles.block}>
								<h2 className={styles.block_title}>{dict.account.topGenres}</h2>
								<div className={styles.genres}>
									{data.topGenres.map((genre) => (
										<Link
											key={genre}
											href={`/genre/${encodeURIComponent(genre)}`}
											className={styles.genre}>
											{genre}
										</Link>
									))}
								</div>
							</section>
						)}
					</div>
				)}
			</div>
			<AccountMain data={data} dict={dict} />
		</div>
	);
}
