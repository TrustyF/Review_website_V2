import { loadRandomPersonSpotlight } from "./person-spotlight-query";
import { PersonSpotlightRow } from "./person-spotlight-row";

// A random qualifying director or actor per visit; PersonSpotlightRow re-rolls client-side.
export async function PersonSpotlightSection() {
	const initial = await loadRandomPersonSpotlight(null, null);
	if (!initial) return null;
	return <PersonSpotlightRow initial={initial} />;
}
