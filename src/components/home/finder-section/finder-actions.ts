"use server";
import { loadFinderStacks } from "./finder-query";
import type { FinderStack } from "./finder-types";

// Three stacks of four on screen; caps what a client can send.
const MAX_EXCLUDE_IDS = 20;

export async function fetchFinderStacks(
	excludeIds: number[],
): Promise<FinderStack[]> {
	const ids = Array.isArray(excludeIds)
		? excludeIds.filter((id) => Number.isInteger(id)).slice(0, MAX_EXCLUDE_IDS)
		: [];
	return loadFinderStacks(ids);
}
