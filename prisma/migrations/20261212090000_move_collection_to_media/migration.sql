-- Collections can now hold any media type (manual collections), so the link moves from Movie to Media.

-- AlterTable
ALTER TABLE "Collection" ALTER COLUMN "externalId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "collectionId" INTEGER,
ADD COLUMN     "collectionPinned" BOOLEAN NOT NULL DEFAULT false;

-- Carry existing TMDB links over before dropping the old column.
UPDATE "Media" AS m
SET "collectionId" = mv."collectionId"
FROM "Movie" AS mv
WHERE mv."mediaID" = m."id" AND mv."collectionId" IS NOT NULL;

-- DropForeignKey
ALTER TABLE "Movie" DROP CONSTRAINT "Movie_collectionId_fkey";

-- DropIndex
DROP INDEX "Movie_collectionId_idx";

-- AlterTable
ALTER TABLE "Movie" DROP COLUMN "collectionId";

-- CreateIndex
CREATE INDEX "Media_collectionId_idx" ON "Media"("collectionId");

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
