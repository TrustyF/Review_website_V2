import {
	Building2,
	Globe,
	Hash,
	Languages,
	Sparkles,
	type LucideIcon,
	Tag,
	User,
} from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useDictionary } from "@/lib/i18n/i18n-context";
import type { LikedTraitKind } from "./explore-like";
import type { ExploreState } from "./explore-state";
import styles from "./explore-like-traits.module.sass";

// Tells "Denis Villeneuve" (a person) from "Legendary" (a studio) at a glance.
const ICONS: Record<LikedTraitKind, LucideIcon> = {
	genre: Tag,
	keyword: Hash,
	person: User,
	studio: Building2,
	language: Languages,
	country: Globe,
};

// "You're looking for:" then what the suggestions share with the liked movie; each tag narrows them to the ones sharing it.
export function ExploreLikeTraits({ state }: { state: ExploreState }) {
	const t = useDictionary().explore;
	const traits = state.liked?.traits ?? [];
	if (traits.length === 0) return null;
	return (
		<div className={styles.traits}>
			<h2 className={styles.label}>
				{/* Filled, like the featured review's "new" sparkle. */}
				<Sparkles
					size={14}
					fill="currentColor"
					strokeWidth={0}
					className={styles.sparkle}
					aria-hidden
				/>
				{t.likeTraits}
			</h2>
			<ul className={styles.list}>
				{traits.map(({ key, kind, label }) => {
					const Icon = ICONS[kind];
					const on = state.traitFilter.includes(key);
					return (
						<li key={key}>
							<Clickable
								className={styles.trait}
								aria-pressed={on}
								data-active={on}
								// Would leave nothing alongside the tags already on.
								disabled={!on && state.traitCount(key) === 0}
								onClick={() => state.toggleTrait(key)}>
								<Icon size={13} className={styles.icon} aria-hidden />
								{label}
							</Clickable>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
