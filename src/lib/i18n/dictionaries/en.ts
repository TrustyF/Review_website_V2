// Source of truth for every translatable UI string — fr.ts must satisfy this
// shape, so a missing French key is a type error rather than a silent gap.
export const en = {
	common: {
		save: "Save",
		saving: "Saving…",
		saved: "Saved.",
		cancel: "Cancel",
		delete: "Delete",
		back: "Back",
		continue: "Continue",
		close: "Close",
		use: "Use",
		undo: "Undo",
		goBack: "Go back",
	},
	// Messages for the shared error notice (see notice-store.ts).
	errors: {
		dismiss: "Dismiss",
		saveFailed: "Couldn't save. Try again.",
		settingsFailed: "Couldn't save your settings. Try again.",
		avatarFailed: "Couldn't change your avatar. Try again.",
		watchlistFailed: "Couldn't update your watchlist. Try again.",
		watchedFailed: "Couldn't update what you've seen. Try again.",
	},
	nav: {
		homeAriaLabel: "arthur's corner home",
		media: "Movies & TV",
		movies: "Movies",
		tv: "TV",
		shorts: "Shorts",
		reading: "Reading",
		manga: "Manga",
		comics: "Comics",
		books: "Books",
		games: "Games",
		activity: "Activity",
		reviews: "Reviews",
		lists: "Lists",
		stats: "Stats",
		addMedia: "Add media",
		userLists: "User lists",
		recommendationRequests: "Rec requests",
		cronLogs: "Cron logs",
		digest: "Digest",
		collectionSuggestions: "Collection suggestions",
		imageCrop: "Image crop",
		openMenu: "Open menu",
		closeMenu: "Close menu",
		devMenuAriaLabel: "Dev menu",
		search: {
			placeholder: "Search…",
			ariaLabel: "Search",
			searching: "Searching…",
			noMatches: "No matches.",
			searchFailed: "Search failed. Try again.",
			seeAllResults: "See all results",
			credit: "credit",
			credits: "credits",
			typeLabels: {
				movie: "Movie",
				short: "Short",
				tvShow: "TV Show",
				manga: "Manga",
				comic: "Comic",
				game: "Game",
				book: "Book",
			},
		},
	},
	auth: {
		signIn: "Sign in",
		signInWithGoogle: "Sign in with Google",
		orDivider: "or",
		email: "Email",
		password: "Password",
		invalidCredentials: "Invalid email or password",
		// This email's account has no password, only Google sign-in.
		useGoogleInstead:
			"This account signs in with Google. Use the Google button above.",
		signingIn: "Signing in…",
		noAccountPrompt: "New here?",
		createAccountLink: "Create an account",
		createAccountTitle: "Create an account",
		name: "Name",
		createAccountButton: "Create account",
		creatingAccount: "Creating account…",
		signupFailed: "Failed to sign up. Try again.",
		signupErrors: {
			emailInvalid: "Enter a valid email address",
			passwordTooShort: "Password must be at least 8 characters",
			passwordTooLong: "Password must be at most 72 characters",
			emailTaken: "An account with this email already exists",
		},
		haveAccountPrompt: "Already have an account?",
		signUpWithGoogle: "Sign up with Google",
		signInFailed: "Couldn't sign in. Check your connection and try again.",
		passwordHint: "At least 8 characters.",
		forgotPassword: "Forgot your password?",
		forgotPasswordTitle: "Reset your password",
		forgotPasswordBody:
			"Enter your account's email and I'll send you a link to set a new password.",
		sendResetLink: "Send reset link",
		sendingResetLink: "Sending…",
		resetRequestFailed: "Couldn't send the link. Try again.",
		resetEmailSent:
			"If an account with a password uses that email, a reset link is on its way. It expires in an hour.",
		backToSignIn: "Back to sign in",
		resetPasswordTitle: "Choose a new password",
		newPassword: "New password",
		setNewPassword: "Set new password",
		resetDone: "Your password has been changed. You can sign in with it now.",
		resetFailed: "Couldn't change your password. Try again.",
		resetErrors: {
			passwordTooShort: "Password must be at least 8 characters",
			passwordTooLong: "Password must be at most 72 characters",
			invalidLink:
				"This reset link is invalid or has expired. Ask for a new one from the sign-in page.",
		},
	},
	account: {
		username: "Username",
		usernamePlaceholder: "Shown instead of your name if set",
		preferredLanguage: "Preferred language",
		newsletterOptIn: "Weekly newsletter",
		newsletterOptInDescription:
			"A weekly recap of what Arthur rated and reviewed.",
		readingSection: "Reading",
		hideSpoilers: "Hide spoilers",
		hideSpoilersDescription:
			"Spoilers stay hidden until you tap them.",
		listAddEmailOptIn: "Recommendation updates",
		listAddEmailOptInDescription:
			"An email when Arthur adds media to a list made for you.",
		settingsAriaLabel: "Account settings",
		settingsTitle: "Settings",
		profileSection: "Profile",
		languageSection: "Language",
		emailsSection: "Emails",
		backToAccount: "Account",
		watchlistCard: "Watchlist",
		memberSince: (date: string) => `Member since ${date}`,
		yourMix: "Seen by type",
		topGenres: "Top genres",
		signOut: "Sign out",
		changeProfilePicture: "Change profile picture",
		chooseProfilePicture: "Choose a profile picture",
		useThisProfilePicture: "Use this profile picture",
		recommendations: "Made for you",
		recommendationsEmpty:
			"No lists yet, ask for a recommendation.",
		askForRecommendation: "Ask for a recommendation",
		askForRecommendationHint:
			"Tell me what you're in the mood for and I'll make you a list.",
		askForRecommendationPending:
			"Got it! Your list will show up below.",
		dangerZoneTitle: "Danger zone",
		dangerZoneSubtitle:
			"Permanently delete your account, watchlist, and lists. This can't be undone.",
		deleteAccount: "Delete account",
		deleteAccountWarning:
			"This permanently deletes your account, watchlist, and lists. There is no undo.",
		typeToConfirm: (phrase: string) => `Type ${phrase} to confirm`,
		deleting: "Deleting…",
		permanentlyDeleteAccount: "Permanently delete account",
		deleteAccountFailed: "Failed to delete account.",
		passwordSection: "Password",
		currentPassword: "Current password",
		changePassword: "Change password",
		passwordChanged: "Password changed.",
		changePasswordErrors: {
			passwordTooShort: "Password must be at least 8 characters",
			passwordTooLong: "Password must be at most 72 characters",
			currentPasswordWrong: "Your current password is incorrect",
		},
	},
	onboarding: {
		steps: {
			language: "Language",
			username: "Username",
			avatar: "Avatar",
			preferences: "Emails",
			tour: "Tour",
		},
		languageStep: {
			title: "Choose your language",
			subtitle: "You can change this later in settings.",
		},
		usernameStep: {
			title: "Pick a username",
			subtitle:
				"Shown instead of your name around the site. You can change it later.",
			placeholder: "Your username",
		},
		avatarStep: {
			title: "Pick a profile picture",
			subtitle: "Click the avatar to choose one.",
		},
		preferencesStep: {
			title: "Choose your emails",
			subtitle:
				"Both are optional.",
		},
		tourStep: {
			title: "Welcome to my corner",
			subtitle: "A quick look around.",
			browse: {
				title: "Browse my library",
				body: "All of the movies, books and games I've rated",
			},
			reviews: {
				title: "Read my reviews",
				body: "The longer write-ups",
			},
			watchlist: {
				title: "Keep a watchlist",
				body: "Save anything from my library to watch later.",
			},
			recommendations: {
				title: "Ask for a recommendation",
				body: "Tell me what you're in the mood for, I'll put a list together for you",
			},
		},
		finish: "Finish",
		skip: "Skip for now",
		stepOf: (step: number, total: number, label: string) =>
			`Step ${step} of ${total}: ${label}`,
	},
	tips: {
		title: "Tip",
		// Shown after the title ("Tip — Watchlist"); one per id in tip-ids.ts.
		labels: {
			watchlist: "Watchlist",
			watched: "Seen",
			difficulty: "Difficulty",
			recommendation: "Recommendations",
			recommendationLists: "Made for you",
			accountWatchlist: "Watchlist",
			mediaTypeSwitcher: "Categories",
		},
		watchlist: "Save it for later.",
		watched: "Mark what you've seen so I don't recommend it.",
		difficulty: "How much effort it takes",
		// Medium/Hard names come from mediaDetail.medium/hard, matching the page's own labels.
		difficultyLevels: {
			none: "None",
			noneDescription: "Easy to get into",
			mediumDescription: "Needs your full attention",
			hardDescription: "Experimental or demanding",
		},
		recommendation: "Tell me your mood, I'll make you a list.",
		recommendationLists: "Your list will show up here when it's ready.",
		accountWatchlist: "Everything you add to your watchlist shows up here.",
		mediaTypeSwitcher: "Switch categories here",
	},
	media: {
		newBadge: "New",
		spoilerNotice: "Contains spoilers. Tap the hidden text to reveal it.",
		spoilerRevealAll: "Reveal all",
		// Short form drawn inside the spoiler bar itself, so keep it compact.
		spoilerOverlay: "Spoilers · tap to reveal",
		// Screen-reader name of a still-hidden spoiler; there's no visible label.
		spoilerLabel: "Spoilers, click to reveal",
		recentSuffix: "recent",
		recentBackToRating: "By rating",
		// Tooltip on the small lines icon under a poster.
		hasReview: "Has review",
		filter: {
			rating: "Rating",
			runtime: "Runtime",
			genres: "Genres",
			difficulty: "Difficulty",
			hideSeen: "Hide what I've seen",
			// First of the media-type tabs on the watchlist and Seen pages.
			allTypes: "All",
			clearFilters: "Clear filters",
			ariaLabel: "Filter",
			noMatches: "No media matches the current filter.",
			difficultyLevels: { easy: "Easy", medium: "Medium", hard: "Hard" },
		},
		sort: {
			rating: "Rating",
			releaseDate: "Release date",
			watchedDate: "Watch date",
			title: "Title",
			dateAdded: "Date added",
			dateSeen: "Date seen",
			ariaLabel: "Sort",
		},
		selection: {
			select: "Select multiple",
			cancel: "Cancel",
			selectAll: "Select all",
			clear: "Clear",
			selected: (count: number) => `${count} selected`,
			addToWatchlist: "Add to watchlist",
			markAsSeen: "Mark as seen",
			unmarkAsSeen: "Unmark as seen",
			removeFromWatchlist: "Remove from watchlist",
			unmarkedResult: (count: number) => `${count} unmarked`,
			removedResult: (count: number) => `${count} removed from watchlist`,
			markedResult: (done: number, skipped: number) =>
				skipped
					? `${done} marked as seen · ${skipped} already ${skipped === 1 ? "was" : "were"}`
					: `${done} marked as seen`,
			addedResult: (done: number, skipped: number) =>
				skipped
					? `${done} added to watchlist · ${skipped} already ${skipped === 1 ? "was" : "were"}`
					: `${done} added to watchlist`,
			failed: "Something went wrong, try again.",
		},
		unrated: "Unrated",
		unknownYear: "Unknown",
		unknownMonth: "Unknown",
		ratingDistribution: {
			title: "Rating distribution",
			ratedAriaLabel: (count: number, tier: string) =>
				`${count} ${count === 1 ? "title" : "titles"} rated ${tier}`,
			ratedTooltip: (count: number, tier: string) => `${count} rated ${tier}`,
			unratedAriaLabel: (count: number) =>
				`${count} ${count === 1 ? "title" : "titles"} unrated`,
			unratedTooltip: (count: number) => `${count} unrated`,
		},
		credits: {
			avgLabel: "avg",
			publicAvgLabel: "public avg",
			noCreditedMedia: "No credited media in the collection.",
			starringIn: "Starring in",
			alsoInvolvedIn: "Also involved in",
		},
	},
	mediaVerb: {
		onLabel: {
			MOVIE: "Watched on",
			SHORT: "Watched on",
			TVSHOW: "Watched on",
			MANGA: "Read on",
			COMIC: "Read on",
			BOOK: "Read on",
			GAME: "Played on",
		},
		rewatchedOnLabel: {
			MOVIE: "Rewatched on",
			SHORT: "Rewatched on",
			TVSHOW: "Rewatched on",
			MANGA: "Reread on",
			COMIC: "Reread on",
			BOOK: "Reread on",
			GAME: "Replayed on",
		},
		rewatchedVerb: {
			MOVIE: "Rewatched",
			SHORT: "Rewatched",
			TVSHOW: "Rewatched",
			MANGA: "Reread",
			COMIC: "Reread",
			BOOK: "Reread",
			GAME: "Replayed",
		},
		recentlyLabel: {
			MOVIE: "Recently watched",
			SHORT: "Recently watched",
			TVSHOW: "Recently watched",
			MANGA: "Recently read",
			COMIC: "Recently read",
			BOOK: "Recently read",
			GAME: "Recently played",
		},
		markAsLabel: {
			MOVIE: "Mark as watched",
			SHORT: "Mark as watched",
			TVSHOW: "Mark as watched",
			MANGA: "Mark as read",
			COMIC: "Mark as read",
			BOOK: "Mark as read",
			GAME: "Mark as played",
		},
		// Multi-select's reverse action, when every selected item is already marked.
		unmarkLabel: {
			MOVIE: "Unmark as watched",
			SHORT: "Unmark as watched",
			TVSHOW: "Unmark as watched",
			MANGA: "Unmark as read",
			COMIC: "Unmark as read",
			BOOK: "Unmark as read",
			GAME: "Unmark as played",
		},
		alreadyLabel: {
			MOVIE: "Already watched",
			SHORT: "Already watched",
			TVSHOW: "Already watched",
			MANGA: "Already read",
			COMIC: "Already read",
			BOOK: "Already read",
			GAME: "Already played",
		},
	},
	home: {
		recentReleases: "Recent releases",
		recentlyAdded: "Recently added",
		anticipatedReleases: "Anticipated releases",
		readFullReview: "Read full review",
		showFeaturedReview: (title: string) => `Show featured review: ${title}`,
		eyebrowFeatured: "Featured review",
		eyebrowNew: "New review",
		// Hero label for an older review rotated in from the archive.
		eyebrowArchive: "From the archive",
		seeAll: "See all",
		// Home section title when an admin swaps "Start here" for a list.
		featuredList: "Featured list",
		yourWatchlist: "Your watchlist",
		lists: "Lists",
		randomPick: "From the archive",
		spinAgain: "Spin again",
		directorSpotlight: "Director spotlight",
		actorSpotlight: "Actor spotlight",
		personSummary: (count: number, avg: string) =>
			`${count} rated ${count === 1 ? "film" : "films"} · ${avg}/10 average`,
		// Home's per-category suggestion stacks.
		finder: {
			title: "Start here",
			subtitle: "A few of my favorites",
			type: {
				MOVIE: "Movies",
				TVSHOW: "Shows",
				GAME: "Games",
				MANGA: "Manga",
			},
		},
		// Home's rotating themed row.
		lens: {
			genre: (name: string) => `Best of ${name}`,
			decade: (decade: number) => `Best of the ${decade}s`,
			goodSubtitle: "Rated 7 or higher",
			collectionSubtitle: "Every entry I've rated, in order",
			gems: "Hidden gems",
			gemsSubtitle: "Not well known but worth a watch",
		},
		// Chip on anticipated-release tiles.
		countdown: {
			outNow: "Out now",
			tomorrow: "Tomorrow",
			in: (time: string) => `In ${time}`,
		},
		// Home page section pointing to /explore.
		explorePromo: {
			title: "Not sure what to watch?",
			pitch: "A few picks based on your mood",
			cta: "Find a movie",
		},
		forYou: "Picked for you",
		favoritesSeen: (seen: number, total: number) =>
			`You've seen ${seen} of my ${total} favorites`,
		recommendationCtaTitle: "Want me to pick something?",
		recommendationCtaButton: "Ask for a recommendation",
		// One-line descriptions under each section title.
		subtitles: {
			anticipatedReleases: "Coming to theaters soon",
			randomPick: "Past reviews",
			activity: "Latest changes",
			recentReleases: "Out in the last few months",
			// The full /recent-releases page, which isn't limited to recent months.
			recentReleasesPage: "The latest releases I've rated",
			recentlyAdded: "The latest titles I've rated",
			recentlyRead: "Latest books, manga and comics",
			recentlyPlayed: "Latest games played",
			yourWatchlist: "Saved for later",
			myWatchlist: "What I plan on watching",
			lists: "Lists I've put together",
			directorSpotlight: "Films from this director",
			actorSpotlight: "Films with this actor",
			forYou: "Rated 8+ by me, new to you",
		},
	},
	watchlist: {
		title: "Watchlisted",
		backToAccount: "Account",
		empty: "Nothing saved yet, add titles from their pages.",
		inWatchlist: "In watchlist",
		addToWatchlist: "Add to watchlist",
		removeFromWatchlist: (title: string) => `Remove ${title} from watchlist`,
		removed: (title: string) => `Removed ${title} from your watchlist`,
		// Signed-out stand-ins for the watchlist/seen buttons on a media page.
		signInToSave: "Sign in to save this to your watchlist",
		signInToMarkSeen: "Sign in to mark this as seen",
	},
	// /seen: everything the user has marked as seen.
	seen: {
		title: "Seen",
		backToAccount: "Account",
		empty: "Nothing here yet, tap the eye on anything you've seen.",
		unmark: (title: string) => `Unmark ${title} as seen`,
		unmarked: (title: string) => `Unmarked ${title} as seen`,
		// Account page card linking to /seen.
		cardTitle: "Seen",
		cardCount: (n: number) => (n === 1 ? "1 title" : `${n} titles`),
	},
	// /explore: one sentence with tappable blanks (mood, length, effort) or a movie to start from, then a few movie suggestions.
	explore: {
		metaTitle: "Find a movie",
		title: "Find a movie",
		surprise: "Surprise me",
		startOver: "Start over",
		noMatches: "Nothing fits all of that. Try another mood or length.",
		seeAll: "See all",
		showFewer: "Show fewer",
		any: "Any",
		// Labels at the top of each blank's menu.
		menuTitles: {
			mood: "Mood",
			time: "Length",
			effort: "Difficulty",
		},
		// Read as one sentence with a pill per answer: "I want something [funny] [short] [easy]".
		sentence: {
			lead: "I want something",
			mood: {
				any: "good",
				funny: "funny",
				feelgood: "feel-good",
				thrilling: "thrilling",
				scary: "scary",
				mindbending: "mind-bending",
				epic: "epic",
			},
			time: {
				any: "any length",
				short: "short",
				regular: "normal",
				long: "long",
			},
			effort: {
				any: "any difficulty",
				easy: "easy",
				medium: "involved",
				hard: "challenging",
			},
			// Second line of the sentence, followed by a movie search: "or like [search a movie]".
			like: "or like",
		},
		likePlaceholder: "search a movie",
		likeClear: (title: string) => `Remove ${title}`,
		// Title over a liked movie's suggestions, followed on the same line by tags for what they share with it.
		likeTraits: "You're looking for:",
		likeNone:
			"Nothing I've rated is close enough to that one. Try another movie.",
		likeFailed:
			"Couldn't load suggestions for that movie. Try again in a moment.",
	},
	unsubscribed: {
		title: "You're unsubscribed",
		titleInvalid: "Link invalid or expired",
		body: "You won't get this email again. You can turn it back on any time from account settings.",
		bodyInvalid:
			"This unsubscribe link couldn't be verified. You can manage your email preferences from account settings.",
		accountSettings: "Account settings",
	},
	errorPage: {
		notFoundTitle: "Page not found",
		notFoundBody: "This page doesn't exist or may have been moved.",
		errorTitle: "Something went wrong",
		errorBody: "This page hit an unexpected error. Try again in a moment.",
		retry: "Try again",
		home: "Back to home",
	},
	lists: {
		empty: "No lists yet.",
		emptyMedia: "No media in this list yet.",
	},
	activity: {
		empty: "No activity recorded yet.",
		reviewed: "Wrote a review",
		watchlisted: "Watchlisted",
		rated: "Rated",
		createdList: "Created list",
		addedTo: "Added to",
	},
	notifications: {
		title: "Notifications",
		unreadAriaLabel: (count: number) => `Notifications (${count} unread)`,
		backToAccount: "Account",
		empty:
			"You're all caught up.",
		markAllRead: "Mark all as read",
		newListForYou: "A new list was made for you",
		createdListForYou: "Created list for you",
		anItem: "An item",
		listAdditionsCaption: (listCreated: boolean, count: number) =>
			`${listCreated ? "Created and added" : "Added"} ${count} item${count === 1 ? "" : "s"}`,
		mediaAdditionsCaption: (count: number) =>
			`Added to ${count} list${count === 1 ? "" : "s"}`,
	},
	recommendationRequest: {
		title: "Ask for a recommendation",
		subtitle:
			"Tell me what you're in the mood for and I'll put a list together for you.",
		backToAccount: "Account",
		messagePlaceholder: "e.g. a mystery series that takes its time…",
		submit: "Send request",
		submitting: "Sending…",
		submitFailed: "Failed to send. Try again.",
		alreadyPendingFailed: "You already have a pending request.",
		historyTitle: "Past requests",
		historyEmpty: "No past requests yet.",
		statusPending: "Pending",
		statusFulfilled: "Fulfilled",
		statusDismissed: "Dismissed",
		viewList: "View list",
		// Label above the admin's optional note on a dismissed request.
		replyLabel: "Reply",
		// Screen-reader label for the request text box (it has no visible label).
		messageLabel: "What you're in the mood for",
		charactersLeft: (n: number) => `${n} characters left`,
		edit: "Edit",
		saving: "Saving…",
		editFailed: "Couldn't save your changes. Try again.",
		withdraw: "Withdraw request",
		withdrawConfirm: "Withdraw this request?",
		withdrawConfirmYes: "Withdraw",
		withdrawFailed: "Couldn't withdraw the request. Try again.",
		// Shown when the request was handled while the user was editing or withdrawing it.
		noLongerPending: "This request has already been handled.",
		statusCancelled: "Withdrawn",
	},
	// Browser-tab titles for pages whose <h1> isn't already a dictionary string.
	pageTitles: {
		account: "Account",
		onboarding: "Welcome",
		search: "Search",
		searchResults: (query: string) => `Search: ${query}`,
	},
	searchPage: {
		promptEmpty: "Search for a title, person, or company.",
		noMatches: (query: string) => `No matches for “${query}”.`,
		titlesSection: "Titles",
		peopleCompaniesSection: "People & Companies",
	},
	mediaDetail: {
		deletedBanner:
			"This item is soft-deleted and hidden from every list. Open the editor to restore it or delete it permanently.",
		openOriginalSource: "Open original source",
		// Stands in for the review on titles that aren't out yet.
		releasing: (date: string) => `Releasing ${date}`,
		notYetReleased: "Not yet released",
		// Button that opens the film or show's video trailer.
		trailer: "Trailer",
		detailsHeading: "Details",
		reviewHeading: "Review",
		overviewLabel: "Overview",
		// Expands an overview cut off after a few lines.
		showAll: "Show all",
		changeLogHeading: "Change log",
		similarHeading: "More like this",
		collectionWatchOrder: "Watch order",
		// Button that switches the page between its current and trial design.
		tryNewLayout: "Try new layout",
		backToOldLayout: "Back to the old layout",
		facts: {
			network: "Network",
			seasons: "Seasons",
			episodes: "Episodes",
			volumes: "Volumes",
			chapters: "Chapters",
			platform: "Platform",
			pages: "Pages",
			isbn: "ISBN",
			runtime: "Runtime",
			budget: "Budget",
			revenue: "Revenue",
			// Return on investment, shown as a multiple of the budget ("2.4x").
			return: "Return",
			releaseDate: "Release date",
			rating: "Audience",
			difficulty: "Difficulty",
			liked: "Liked",
		},
		mediumDifficulty: "Medium difficulty",
		hardDifficulty: "Hard difficulty",
		medium: "Medium",
		hard: "Hard",
		returnOnInvestment: "Return on investment",
		byCreditPrefix: "by",
		cast: "Cast",
		studio: "Studio",
		creditsHeading: "Credits",
	},
	castPhotos: {
		showLess: "Show less",
		showAll: (count: number) => `Show all ${count}`,
	},
	changeLog: {
		empty: "No changes recorded yet.",
		deleted: "Deleted",
		deleteEntryAriaLabel: "Delete change log entry",
		fields: {
			rating: "Rating",
			liked: "Liked",
			difficulty: "Difficulty",
			body: "Review",
			reviewedOn: "Reviewed on",
		},
		yes: "Yes",
		no: "No",
		gapDaysLater: (n: number) => `${n} day${n === 1 ? "" : "s"} later`,
		gapMonthsLater: (n: number) => `${n} month${n === 1 ? "" : "s"} later`,
		gapYearsLater: (n: number) => `${n} year${n === 1 ? "" : "s"} later`,
	},
	stats: {
		title: "Stats",
		yearScope: {
			all: "All",
		},
		tiles: {
			titles: "Titles tracked",
			longestStreak: "Longest review streak",
			daysUnit: (n: number) => `day${n === 1 ? "" : "s"}`,
			reviewsWritten: "Reviews written",
			avgRating: "Average rating",
			movieTimeWatched: "Movie time watched",
			hoursUnit: "h",
		},
		mediaByType: {
			title: "Catalog by type",
		},
		modeToggle: {
			titles: "Titles",
			rating: "Avg rating",
		},
		titleCount: (count: number) => `${count} title${count === 1 ? "" : "s"}`,
		worldMap: {
			title: "Where it's from",
			subtitle: "Titles by country of origin",
			topCountriesTitle: "Top countries",
			tooltipRating: (rating: number, count: number) =>
				`${rating.toFixed(1)}/10 (${count} title${count === 1 ? "" : "s"})`,
			noRating: "No ratings yet",
			fewer: "Fewer",
			more: "More",
			lower: "Lower",
			higher: "Higher",
			resetZoom: "Reset zoom",
		},
		topGenres: {
			title: "Top genres",
		},
		topPeople: {
			title: "Top people",
			empty: "No credited people yet.",
			roleActors: "Actors",
			roleDirectors: "Directors",
		},
		ratingDistribution: {
			title: "Rating distribution",
			subtitle: (items: string, unrated: number) =>
				unrated > 0
					? `Number of ${items} per rating · ${unrated} unrated`
					: `Number of ${items} per rating`,
			mySeries: "My ratings",
			publicSeries: "Public ratings",
		},
		vsPublic: {
			mySeries: "My average",
			publicSeries: "Public",
			// Plural nouns filled into the copy below, keyed like nav.search.typeLabels.
			typePlurals: {
				movie: "movies",
				short: "shorts",
				tvShow: "TV shows",
				manga: "manga",
				comic: "comics",
				game: "games",
				book: "books",
			},
			notEnoughData: (items: string) => `Not enough rated ${items} yet.`,
			byDecade: {
				title: "Ratings by release decade",
			},
			byReviewYear: {
				title: "Ratings by year reviewed",
			},
			byRuntime: {
				title: "Ratings by runtime",
				subtitle: "Runtime in minutes",
				tickUnder: (minutes: number) => `<${minutes}`,
				tickOver: (minutes: number) => `${minutes}+`,
				moviesOnly: "Runtime is only tracked for movies.",
			},
			byPopularity: {
				title: "Ratings by popularity",
				subtitle: "Least to most popular",
				tick: (from: number, to: number) => `${from}–${to}%`,
				moviesAndTvOnly: "Popularity is only tracked for movies and TV shows.",
			},
			scatter: {
				title: "My rating vs. public rating",
				subtitle: "One dot per title",
				xLabel: "Public rating",
				yLabel: "My rating",
				diagonal: "Same rating",
				higherLegend: "I rated higher",
				lowerLegend: "I rated lower",
				higher: "I rated higher",
				same: "About the same",
				lower: "I rated lower",
				scaleRaw: "Raw",
				scaleFit: "Fitted",
				// Rendered as "fitFrom › fitTo", the chevron drawn between them.
				fitFrom: (avg: string, spread: string) =>
					`Public avg ${avg} ±${spread}`,
				fitTo: (avg: string, spread: string) => `my avg ${avg} ±${spread}`,
				avgDiff: "Average difference",
				avgDiffHigher: (points: string) =>
					`I rate ${points} points higher on average`,
				avgDiffLower: (points: string) =>
					`I rate ${points} points lower on average`,
				avgDiffSame: "Same as the public on average",
				agreement: "Taste agreement",
				agreementLevels: {
					veryHigh: "We rank titles very similarly",
					high: "We mostly rank titles the same way",
					some: "We rank titles somewhat alike",
					little: "Our rankings have little in common",
					opposite: "We tend to rank titles oppositely",
				},
				percent: (value: number) => `${value}%`,
				tooltip: (my: number, pub: number) => `Me ${my}/10 · Public ${pub}/10`,
			},
		},
		timeline: {
			notEnoughData: "Not enough logged titles yet.",
			calendar: {
				title: "Review calendar",
				moreTitles: (count: number) => `+${count} more`,
			},
			ratingOverTime: {
				title: "Average rating over time",
			},
			genreShift: {
				title: "Genres over time",
				subtitle: "Share of titles logged",
				other: "Other",
			},
			age: {
				title: "How old the things I watch are",
				subtitle: "Release year vs. when I logged it",
				dot: "One title",
				xLabel: "Year logged",
				yLabel: "Release year",
				sameYear: "Released the year I logged it",
				tooltip: (released: number, logged: number) =>
					`Released ${released} · Logged ${logged}`,
			},
		},
		reviewsByYear: {
			title: "Reviews per year",
			tooltip: (count: number, year: number) =>
				`${count} review${count === 1 ? "" : "s"} in ${year}`,
		},
		mediaByDecade: {
			title: "Catalog by decade",
			tick: (decade: number) => `${decade}s`,
			tooltip: (count: number, decadeLabel: string) =>
				`${count} title${count === 1 ? "" : "s"} from the ${decadeLabel}`,
		},
	},
	digest: {
		subject: "What I've been watching",
		previewText: "My latest review, plus what I've been watching this week",
		weeklyDigestFallbackHeadline: "Weekly Digest",
		latestReviews: "Latest reviews",
		recentActivity: "Recent activity",
		seeMore: "See more",
		// Section of watchlisted titles released in the last few weeks.
		outNow: "Out now",
		subscribedFooter:
			"You're getting this because you signed up for updates from Arthur's Corner.",
		manageSubscription: "Manage your subscription",
		unsubscribe: "Unsubscribe",
	},
	// Batched email for additions to a recommendation list made for the reader.
	listAdditionEmail: {
		subjectOneList: (listTitle: string) => `New picks in “${listTitle}”`,
		subjectManyLists: "New picks in your lists",
		subjectNewList: (listTitle: string) => `A new list for you: ${listTitle}`,
		intro: (count: number) =>
			`I added ${count} new pick${count === 1 ? "" : "s"} for you.`,
		introNewListOnly: "I made a new list for you.",
		newListBadge: "New list",
		moreItems: (count: number) => `+${count} more`,
		footer:
			"You're getting this because recommendation updates are turned on in your settings.",
	},
	passwordResetEmail: {
		subject: "Reset your password",
		intro:
			"Someone asked to reset the password for your account. Use the button below to choose a new one. The link expires in an hour.",
		button: "Choose a new password",
		ignore:
			"If you didn't ask for this, ignore this email. Your password won't change.",
	},
};

export type Dictionary = typeof en;
