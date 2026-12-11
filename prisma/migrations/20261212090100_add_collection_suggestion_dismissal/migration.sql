-- CreateTable
CREATE TABLE "CollectionSuggestionDismissal" (
    "stem" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionSuggestionDismissal_pkey" PRIMARY KEY ("stem")
);

