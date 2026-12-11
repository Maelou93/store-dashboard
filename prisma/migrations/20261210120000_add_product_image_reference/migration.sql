-- Photo de réception du produit (dashboard uniquement, non affichée sur le site).
-- Ajout d'une colonne facultative : aucune donnée existante n'est modifiée.
ALTER TABLE "product" ADD COLUMN "imageReference" TEXT;
