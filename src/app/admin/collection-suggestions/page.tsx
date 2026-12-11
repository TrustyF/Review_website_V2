import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { loadCollectionSuggestions } from "@/server/collections/collection-suggestions";
import { CollectionSuggestionsClient } from "./collection-suggestions-client";

export const metadata: Metadata = { title: "Collection suggestions" };

// Titles sharing a name that aren't grouped yet; the admin confirms, trims or dismisses each group.
export default async function CollectionSuggestionsPage() {
	const session = await auth();
	if (session?.user?.role !== "ADMIN") notFound();
	const suggestions = await loadCollectionSuggestions();
	return <CollectionSuggestionsClient suggestions={suggestions} />;
}
