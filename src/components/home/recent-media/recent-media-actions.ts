"use server";
import {
	loadRecentMediaSection,
	RecentMediaSectionData,
} from "./recent-media-query";
import { isRecentMediaGroup } from "./recent-media-groups";

// The page passes at most a handful of ids; anything else is ignored.
const MAX_EXCLUDE_IDS = 20;

export async function fetchRecentMediaSection(
	group: string,
	excludeIds: number[] = [],
): Promise<RecentMediaSectionData> {
	if (!isRecentMediaGroup(group)) throw new Error("Unknown media group");
	const ids = (Array.isArray(excludeIds) ? excludeIds : [])
		.filter((id) => Number.isInteger(id))
		.slice(0, MAX_EXCLUDE_IDS);
	return loadRecentMediaSection(group, ids);
}
