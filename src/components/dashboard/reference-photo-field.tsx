"use client";

import { uploadFiles } from "@/utils/uploadthing";
import { IconCamera, IconEyeOff, IconPhoto, IconTrash } from "@tabler/icons-react";
import { useEffect, useMemo, useRef } from "react";

// Valeur du champ : URL déjà enregistrée, nouveau fichier pas encore envoyé, ou rien.
export type ReferencePhoto = string | File | null;

/** Envoie le fichier sur UploadThing si besoin et renvoie l'URL à enregistrer (ou null). */
export async function resolveReferencePhoto(value: ReferencePhoto): Promise<string | null> {
  if (!value) return null;
  if (typeof value === "string") return value;
  const result = await uploadFiles("imageUploader", { files: [value] });
  const url = result?.[0]?.url;
  if (!url) throw new Error("Envoi de la photo de réception échoué");
  return url;
}

// Photo pour reconnaître le produit à la réception des colis.
// Elle n'est jamais affichée sur le site : seulement dans le dashboard et l'app Stock.
export function ReferencePhotoField({
  value,
  onChange,
}: {
  value: ReferencePhoto;
  onChange: (value: ReferencePhoto) => void;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(
    () => (value instanceof File ? URL.createObjectURL(value) : value || null),
    [value],
  );
  useEffect(() => {
    return () => {
      if (value instanceof File && preview) URL.revokeObjectURL(preview);
    };
  }, [value, preview]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onChange(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-4">
      <div>
        <h3 className="font-semibold">Photo de réception</h3>
        <p className="flex items-center gap-1.5 text-sm text-neutral-500">
          <IconEyeOff className="size-4 shrink-0" />
          Pas visible sur le site : sert à reconnaître le produit quand vous le recevez.
        </p>
      </div>

      {preview ? (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Photo de réception"
            className="size-24 shrink-0 rounded-xl object-cover shadow-sm"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {value instanceof File && (
              <span className="text-xs text-neutral-500">Sera envoyée à l&apos;enregistrement</span>
            )}
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex h-10 items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold shadow-sm active:scale-[0.99]"
            >
              <IconCamera className="size-5" />
              Changer
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-red-600 active:bg-red-50"
            >
              <IconTrash className="size-5" />
              Retirer
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-neutral-900 font-semibold text-white active:scale-[0.99]"
          >
            <IconCamera className="size-5" />
            Prendre
          </button>
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold shadow-sm active:scale-[0.99]"
          >
            <IconPhoto className="size-5" />
            Choisir
          </button>
        </div>
      )}

      {/* capture : ouvre directement l'appareil photo sur téléphone */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );
}
