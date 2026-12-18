import { Clock, Eye } from "lucide-react";
import { Link } from "@/components/ui/link";
import { loginHref } from "@/lib/auth/return-to";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import styles from "@/components/media/media-action-button/media-action-button.module.sass";

type Props = {
	mediaId: number;
	dict: Dictionary;
};

// Signed-out stand-ins for the watchlist/seen toggles: same icons, but they lead to sign-in.
export function SignedOutMediaActions({ mediaId, dict }: Props) {
	const href = loginHref(`/media/${mediaId}`);
	const watchlistLabel = dict.watchlist.signInToSave;
	const watchedLabel = dict.watchlist.signInToMarkSeen;

	return (
		<>
			<Link
				href={href}
				className={styles.trigger}
				title={watchlistLabel}
				aria-label={watchlistLabel}>
				<Clock size={16} />
			</Link>
			<Link
				href={href}
				className={styles.trigger}
				title={watchedLabel}
				aria-label={watchedLabel}>
				<Eye size={16} />
			</Link>
		</>
	);
}
