import { loadFinderStacks } from "./finder-query";
import { FinderPanel } from "./finder-panel";

export async function FinderSection() {
	const stacks = await loadFinderStacks();
	if (stacks.length === 0) return null;
	return <FinderPanel initial={stacks} />;
}
