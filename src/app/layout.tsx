import type { Metadata } from "next";
import "./styles/globals.sass";
import React from "react";
import Navbar from "@/components/navbar/nav-bar";
import { DevMenu } from "@/components/dev-menu/dev-menu";
import { MobileViewportListener } from "@/lib/mobile-viewport-listener";
import { RrwebAnalytics } from "@/lib/analytics/rrweb-analytics";
import MediaEditorModal from "@/components/media/media-management/media-editor/media-editor-modal";
import { FeaturedManagerModal } from "@/components/home/featured-review/featured-manager/featured-manager-modal";
import { HomeHighlightModal } from "@/components/home/finder-section/home-highlight-modal";
import { AuthSessionProvider } from "@/components/auth/session-provider";
import { VersionBadge } from "@/components/version-badge/version-badge";
import { NoticeViewport } from "@/components/ui/notice/notice-viewport";
import { AvatarProvider } from "@/components/account/avatar-context";
import { WatchlistProvider } from "@/components/watchlist/watchlist-context";
import { WatchedProvider } from "@/components/watched/watched-context";
import { TipsProvider } from "@/components/tips/tips-context";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { I18nProvider } from "@/lib/i18n/i18n-context";
import { getLocale } from "@/lib/i18n/get-locale";
import { getShowSpoilers } from "@/lib/spoilers/get-show-spoilers";
import { ShowSpoilersProvider } from "@/lib/spoilers/show-spoilers-context";
import { personIdentity } from "@/lib/identity";

import { fontVariables } from "./fonts";

const SITE_URL = process.env.SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
	title: {
		default:
			"Arthur's corner — Arthur Sirjacobs' movie, TV, book & game reviews",
		template: "%s — Arthur's corner",
	},
	description:
		"Arthur Sirjacobs' personal reviews and ratings of movies, TV shows, books, comics, manga and games.",
	authors: [{ name: "Arthur Sirjacobs", url: SITE_URL }],
	creator: "Arthur Sirjacobs",
	// Needed to resolve relative openGraph.images URLs into absolute ones for link-preview crawlers. Override via SITE_URL once deployed.
	metadataBase: new URL(SITE_URL),
	alternates: { canonical: "/" },
	openGraph: {
		siteName: "Arthur's corner",
		type: "website",
		url: SITE_URL,
	},
	twitter: {
		card: "summary_large_image",
	},
};

const websiteJsonLd = {
	"@context": "https://schema.org",
	"@type": "WebSite",
	name: "Arthur's corner",
	url: SITE_URL,
	author: { "@id": personIdentity["@id"] },
};

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const [locale, showSpoilers] = await Promise.all([
		getLocale(),
		getShowSpoilers(),
	]);
	const personJsonLd = {
		"@context": "https://schema.org",
		"@type": "Person",
		...personIdentity,
	};

	return (
		<html lang={locale} className={fontVariables}>
			<head>
				{/* Person + WebSite entities so Google can associate this site with the "Arthur Sirjacobs" name query. */}
				<script
					type="application/ld+json"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: static, no user input
					dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
				/>
				<script
					type="application/ld+json"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: static, no user input
					dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
				/>
			</head>
			<body>
				<I18nProvider locale={locale}>
					<ShowSpoilersProvider value={showSpoilers}>
						<AuthSessionProvider>
							<AvatarProvider>
								<WatchlistProvider>
									<WatchedProvider>
										<TipsProvider>
											<Navbar />
											<DevMenu />
											<MobileViewportListener />
											<RrwebAnalytics />
											<MediaEditorModal />
											<FeaturedManagerModal />
											<HomeHighlightModal />
											<VersionBadge />
											<NoticeViewport />
											<main>{children}</main>
										</TipsProvider>
									</WatchedProvider>
								</WatchlistProvider>
							</AvatarProvider>
						</AuthSessionProvider>
					</ShowSpoilersProvider>
				</I18nProvider>
			</body>
			<SpeedInsights />
			<Analytics />
		</html>
	);
}
