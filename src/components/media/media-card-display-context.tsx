"use client";
import { createContext, ReactNode, useContext } from "react";

type MediaCardDisplayOptions = {
	showRating: boolean;
	showTitle: boolean;
	showReviewIcon: boolean;
	// Movie/TV mini cards' own release date, in the info row's children slot — off
	// by default since most grids already show a rating there instead.
	showReleaseDate: boolean;
	// Poster's "in watchlist" pill; off on /watchlist, where it'd be on every card.
	showWatchlistPill: boolean;
	// Off by default for small, fixed-count rows (home page sections) — the pop-in-avoidance
	// fade only earns its keep on the large catalog grids where many posters batch-mount at once.
	fade: boolean;
	// Off for rows made only of seen titles, where every card would be dimmed.
	dimWatched: boolean;
};

const defaultOptions: MediaCardDisplayOptions = {
	showRating: true,
	showTitle: true,
	showReviewIcon: true,
	showReleaseDate: false,
	showWatchlistPill: true,
	fade: true,
	dimWatched: true,
};

const MediaCardDisplayContext =
	createContext<MediaCardDisplayOptions>(defaultOptions);

type ProviderProps = {
	showRating?: boolean | undefined;
	showTitle?: boolean | undefined;
	showReviewIcon?: boolean | undefined;
	showReleaseDate?: boolean | undefined;
	showWatchlistPill?: boolean | undefined;
	fade?: boolean | undefined;
	dimWatched?: boolean | undefined;
	children: ReactNode;
};

// Lets a page opt a grid out of rating/title/review icon on mini cards without threading props through every grid layer down to MediaMiniCardShell.
export function MediaCardDisplayProvider({
	showRating = defaultOptions.showRating,
	showTitle = defaultOptions.showTitle,
	showReviewIcon = defaultOptions.showReviewIcon,
	showReleaseDate = defaultOptions.showReleaseDate,
	showWatchlistPill = defaultOptions.showWatchlistPill,
	fade = defaultOptions.fade,
	dimWatched = defaultOptions.dimWatched,
	children,
}: ProviderProps) {
	return (
		<MediaCardDisplayContext.Provider
			value={{
				showRating,
				showTitle,
				showReviewIcon,
				showReleaseDate,
				showWatchlistPill,
				fade,
				dimWatched,
			}}>
			{children}
		</MediaCardDisplayContext.Provider>
	);
}

export function useMediaCardDisplay(): MediaCardDisplayOptions {
	return useContext(MediaCardDisplayContext);
}
