export type Collection = {
  id: string;
  nom: string;
  description: string | null;
  slug: string;
  /** "categorie", "mise_en_avant" ou vide (autre). */
  type?: string | null;
  /** Famille de la catégorie (ex. Robes → Vêtements). */
  parentId?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProductCollection = {
  id: string;
  productId: string;
  collectionId: string;
  collection: Collection;
};

export type ProductVariant = {
  id: string;
  productId: string;
  taille: string | null;
  couleur: string | null;
  couleurHex: string | null;
  prix: number | null;
  quantity: number;
  stockZeroEnabled: boolean;
  sku: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TypeProduct = {
  id: string;
  nom: string;
  slug: string;
  description: string | null;
  prix: number;
  prixReduit: number | null;
  images: string[];
  /** Photo de réception : dashboard uniquement, jamais affichée sur le site. */
  imageReference?: string | null;
  quantity: number | null;
  actif: boolean;
  createdAt: Date;
  updatedAt: Date;
  variants: ProductVariant[];
  collections: ProductCollection[];
};
