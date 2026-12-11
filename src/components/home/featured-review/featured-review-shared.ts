import { Folder, Sparkles, Heart, type LucideIcon } from "lucide-react";
import { MediaRecord } from "@/components/media/types";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

// One entry per .eyebrow state — icon is optional per variant, so a future label needs no changes to how cards render it.
type EyebrowVariant = {
	label: string;
	icon?: LucideIcon;
};

// Older than this, a non-featured review is labelled as coming from the archive.
const NEW_REVIEW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export function eyebrowFor(
	review: NonNullable<MediaRecord["review"]>,
	dict: Dictionary,
): EyebrowVariant {
	if (review.featured) return { label: dict.home.eyebrowFeatured, icon: Heart };
	const written = review.reviewDate ?? review.createDate;
	if (Date.now() - written.getTime() > NEW_REVIEW_DAYS * DAY_MS) {
		return { label: dict.home.eyebrowArchive, icon: Folder };
	}
	return { label: dict.home.eyebrowNew, icon: Sparkles };
}
