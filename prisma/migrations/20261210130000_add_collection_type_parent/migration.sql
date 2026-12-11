-- Deux types de collections : catégories (ce qu'est le produit) et mises en avant.
-- Les catégories peuvent appartenir à une famille (ex. Robes → Vêtements).
-- Ajout de colonnes facultatives uniquement : aucune collection ni aucun produit n'est supprimé.
ALTER TABLE "collection" ADD COLUMN "type" TEXT;
ALTER TABLE "collection" ADD COLUMN "parentId" TEXT;
ALTER TABLE "collection" ADD CONSTRAINT "collection_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "collection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Classement des collections existantes, comme le menu du site.
UPDATE "collection" SET "type" = 'categorie'
  WHERE "slug" IN ('vetements', 'chaussures', 'sacs', 'accessoires',
                   'hauts-top', 'pantalons', 'ensembles', 'manteaux-vestes', 'jupes', 'robes', 'maillot-de-bain',
                   'baskets', 'sandales', 'ballerines', 'talons', 'mocassins', 'mules', 'bottes');

UPDATE "collection" SET "parentId" = (SELECT "id" FROM "collection" WHERE "slug" = 'vetements')
  WHERE "slug" IN ('hauts-top', 'pantalons', 'ensembles', 'manteaux-vestes', 'jupes', 'robes', 'maillot-de-bain');

UPDATE "collection" SET "parentId" = (SELECT "id" FROM "collection" WHERE "slug" = 'chaussures')
  WHERE "slug" IN ('baskets', 'sandales', 'ballerines', 'talons', 'mocassins', 'mules', 'bottes');

UPDATE "collection" SET "type" = 'mise_en_avant'
  WHERE "slug" IN ('nouveautes', 'derniere-chance', 'disponible-de-suite');
