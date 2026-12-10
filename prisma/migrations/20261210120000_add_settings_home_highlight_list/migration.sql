-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "homeHighlightListId" INTEGER;

-- AddForeignKey
ALTER TABLE "Settings" ADD CONSTRAINT "Settings_homeHighlightListId_fkey" FOREIGN KEY ("homeHighlightListId") REFERENCES "List"("id") ON DELETE SET NULL ON UPDATE CASCADE;
