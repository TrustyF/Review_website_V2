-- MovieFormat gains SHORT; recreated rather than ADD VALUE so the value is usable within this migration.
ALTER TYPE "MovieFormat" RENAME TO "MovieFormat_old";
CREATE TYPE "MovieFormat" AS ENUM ('FILM', 'SHORT', 'DOCUMENTARY', 'STAGE');
ALTER TABLE "Movie" ALTER COLUMN "format" TYPE "MovieFormat" USING ("format"::text::"MovieFormat");
DROP TYPE "MovieFormat_old";

-- Shorts become MOVIE rows with format SHORT (a short documentary counts as a short).
UPDATE "Movie" mv SET "format" = 'SHORT'
FROM "Media" m
WHERE m."id" = mv."mediaID" AND m."type" = 'SHORT';
UPDATE "Media" SET "type" = 'MOVIE' WHERE "type" = 'SHORT';
-- Ingest never wrote SHORT origins; kept so the cast below can't fail on stray rows.
UPDATE "Genre" SET "origin" = 'MOVIE' WHERE "origin" = 'SHORT';
UPDATE "Role" SET "origin" = 'MOVIE' WHERE "origin" = 'SHORT';

-- MediaType loses SHORT.
ALTER TYPE "MediaType" RENAME TO "MediaType_old";
CREATE TYPE "MediaType" AS ENUM ('MOVIE', 'TVSHOW', 'MANGA', 'COMIC', 'GAME', 'BOOK');
ALTER TABLE "Media" ALTER COLUMN "type" TYPE "MediaType" USING ("type"::text::"MediaType");
ALTER TABLE "Genre" ALTER COLUMN "origin" TYPE "MediaType" USING ("origin"::text::"MediaType");
ALTER TABLE "Role" ALTER COLUMN "origin" TYPE "MediaType" USING ("origin"::text::"MediaType");
DROP TYPE "MediaType_old";
