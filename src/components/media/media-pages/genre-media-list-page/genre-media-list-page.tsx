import { notFound } from "next/navigation";
import { db } from "@/server/db/client";
import { FilteredMediaPage } from "@/components/media/media-pages/filtered-media-page/filtered-media-page";

type Props = {
	name: string;
};

// Genre's own filtered catalog view, reached from the stats page's top-genres
// list. A name can span multiple MediaType "origin" rows, so match them all.
export async function GenreMediaListPage({ name }: Props) {
	const genres = await db.genre.findMany({ where: { name } });
	if (genres.length === 0) notFound();
	const genreIds = genres.map((g) => g.id);

	return (
		<FilteredMediaPage
			title={name}
			where={{ mediaGenres: { some: { genreId: { in: genreIds } } } }}
		/>
	);
}
