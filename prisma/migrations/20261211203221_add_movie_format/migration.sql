-- CreateEnum
CREATE TYPE "MovieFormat" AS ENUM ('FILM', 'DOCUMENTARY', 'STAGE');

-- AlterTable
ALTER TABLE "Movie" ADD COLUMN     "format" "MovieFormat";

-- Backfill: same rules as detectMovieFormat in src/server/tmdb/ingest/movie-format.ts.
UPDATE "Movie" m SET "format" = 'STAGE'
WHERE EXISTS (
  SELECT 1 FROM "MediaKeyword" mk JOIN "Keyword" k ON k."id" = mk."keywordId"
  WHERE mk."mediaId" = m."mediaID"
    AND lower(k."name") IN ('filmed play', 'filmed theater', 'live theatre', 'live performance')
);

UPDATE "Movie" m SET "format" = 'DOCUMENTARY'
WHERE m."format" IS NULL AND EXISTS (
  SELECT 1 FROM "MediaGenre" mg JOIN "Genre" g ON g."id" = mg."genreId"
  WHERE mg."mediaId" = m."mediaID" AND g."name" = 'Documentary'
);

UPDATE "Movie" SET "format" = 'FILM' WHERE "format" IS NULL;
