// Grilles de tailles proposées pour créer les variantes d'un produit.

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

/** Pointures de `from` à `to` avec les demi-pointures : 34, 34,5, 35… */
const halfRange = (from: number, to: number) =>
  Array.from({ length: (to - from) * 2 + 1 }, (_, i) => {
    const n = from + i / 2;
    return Number.isInteger(n) ? String(n) : `${Math.floor(n)},5`;
  });

export const SIZE_GRIDS = [
  { key: "vetements", label: "Vêtements", sizes: ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"] },
  { key: "numerique", label: "30 à 45", sizes: range(30, 45) },
  { key: "chaussures", label: "Chaussures", sizes: halfRange(34, 45) },
] as const;

export type SizeGridKey = (typeof SIZE_GRIDS)[number]["key"];

const LETTER_ORDER = ["Taille unique", "XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

/** Rang d'une taille pour le tri : lettres d'abord (XS → XXL), puis nombres croissants, puis le reste. */
export function sizeRank(taille: string | null): number {
  if (!taille) return -1;
  const letter = LETTER_ORDER.indexOf(taille.toUpperCase() === "TAILLE UNIQUE" ? "Taille unique" : taille.toUpperCase());
  if (letter !== -1) return letter;
  const n = Number(taille.replace(",", "."));
  if (!Number.isNaN(n)) return 100 + n;
  return 10000;
}

/** Trie des variantes par taille (ordre naturel), puis par couleur. */
export function sortBySize<T extends { taille: string | null; couleur: string | null }>(list: T[]): T[] {
  return [...list].sort(
    (a, b) =>
      sizeRank(a.taille) - sizeRank(b.taille) ||
      (a.taille ?? "").localeCompare(b.taille ?? "") ||
      (a.couleur ?? "").localeCompare(b.couleur ?? ""),
  );
}

/**
 * Type de grille d'un produit d'après ses tailles existantes :
 * lettres (XS, M, XL…) → vêtements ; demi-pointures (38,5) ou produit rangé dans Chaussures → chaussures ;
 * autres nombres (36, 38, 40) → 30 à 45. Rien de reconnaissable (aucune taille, Taille unique) → null.
 */
export function detectSizeGrid(tailles: (string | null)[], isShoe = false): SizeGridKey | null {
  const list = tailles.map((t) => (t ?? "").trim().toUpperCase()).filter((t) => t && t !== "TAILLE UNIQUE");
  if (list.length === 0) return null;
  const letters = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
  if (list.some((t) => letters.includes(t))) return "vetements";
  const numbers = list.filter((t) => /^\d+([.,]\d+)?$/.test(t));
  if (numbers.length === 0) return null;
  if (isShoe || numbers.some((t) => /[.,]5$/.test(t))) return "chaussures";
  return "numerique";
}
