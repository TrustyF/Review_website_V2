-- Collections now go away with their last member; clear out the ones already empty.
DELETE FROM "Collection" AS c
WHERE NOT EXISTS (SELECT 1 FROM "Media" AS m WHERE m."collectionId" = c."id");
