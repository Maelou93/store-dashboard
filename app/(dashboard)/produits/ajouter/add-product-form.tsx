"use client";
import UploadImagesDeferred from "@/components/dashboard/upload-images-deferred";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useImageUploadStore } from "@/store/ImageUploadStore";
import { Collection } from "@/types/product";
import { uploadFiles, useUploadThing } from "@/utils/uploadthing";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ReferencePhotoField,
  resolveReferencePhoto,
  type ReferencePhoto,
} from "@/components/dashboard/reference-photo-field";
import { CollectionsPicker } from "@/components/dashboard/collections-picker";
import { VariantsEditor } from "@/components/dashboard/variants-editor";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import z from "zod";

const variantSchema = z.object({
  taille: z.string().optional(),
  couleur: z.string().optional(),
  couleurHex: z.string().optional(),
  prix: z.string().optional(),
  quantity: z.string().optional(),
  stockZeroEnabled: z.boolean().default(false),
  sku: z.string().optional(),
});

const productSchema = z.object({
  nom: z.string().min(3, {
    message: "Précisez un titre",
  }),
  description: z.string().optional(),
  prix: z.string(),
  prixReduit: z.string().optional(),
  actif: z.boolean(),
  collections: z.array(z.string()),
  images: z.array(z.string()),
  variants: z.array(variantSchema).default([]),
});

export const AddProductForm = () => {
  const router = useRouter();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [referencePhoto, setReferencePhoto] = useState<ReferencePhoto>(null);

  // Store pour les images
  const { pendingImages, clearPendingImages, resetAll } = useImageUploadStore();

  // Hook UploadThing
  const { startUpload } = useUploadThing("imageUploader", {
    onClientUploadComplete: () => {},
    onUploadError: (error: Error) => {
      console.error("Erreur upload:", error);
      alert(`Erreur: ${error.message}`);
    },
  });


  useEffect(() => {
    const getColections = async () => {
      try {
        const response = await fetch("/api/collections");
        if (response.ok) {
          const data = await response.json();
          setCollections(data);
        }
      } catch (error) {}
    };
    getColections();
  }, []);

  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      nom: "",
      description: "",
      prix: "",
      prixReduit: "",
      // Inactif au départ : le produit n'apparaît sur le site qu'une fois activé.
      actif: false,
      collections: [],
      images: [],
      variants: [],
    },
  });


  // Fonction pour uploader les images vers UploadThing
  const uploadImagesToUploadThing = async (
    files: File[]
  ): Promise<string[]> => {
    if (files.length === 0) return [];

    try {
      // Essayons d'abord avec uploadFiles (méthode alternative)
      const result = await uploadFiles("imageUploader", { files });

      if (!result) {
        throw new Error("Upload échoué - aucun résultat retourné");
      }

      return result.map((file) => file.url);
    } catch (error) {
      console.error("Erreur upload images:", error);

      // Si uploadFiles échoue, essayons avec startUpload
      try {
        if (startUpload && typeof startUpload === "function") {
          const hookResult = await startUpload(files);
          if (!hookResult) {
            throw new Error("Hook upload échoué");
          }
          return hookResult.map((file) => file.url);
        }
      } catch (hookError) {
        console.error("Hook upload également échoué:", hookError);
      }

      throw error;
    }
  };

  async function onSubmit(values: z.infer<typeof productSchema>) {
    setIsSubmitting(true);

    try {
      let finalImageUrls = [...values.images];

      // Upload des images en attente
      if (pendingImages.length > 0) {
        const uploadedUrls = await uploadImagesToUploadThing(
          pendingImages.map((img) => img.file)
        );
        finalImageUrls = [...finalImageUrls, ...uploadedUrls];

        // Nettoyer les images en attente après upload réussi
        clearPendingImages();
      }

      const productData = {
        ...values,
        images: finalImageUrls,
        imageReference: await resolveReferencePhoto(referencePhoto),
      };

      const response = await fetch("/api/produits", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(productData),
      });

      if (response.ok) {
        await response.json();

        // Reset complet du store
        resetAll();

        router.push("/produits");
      } else {
        const errorData = await response.json().catch(() => ({
          error: "Erreur lors de la création du produit",
        }));
        console.error("Erreur lors de la création:", errorData);
        alert(
          `Erreur lors de la création du produit: ${
            errorData.error || errorData.details || "Erreur inconnue"
          }`
        );
      }
    } catch (error) {
      console.error("Erreur:", error);
      alert("Erreur lors de l'upload des images ou de la création du produit");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full">
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-6">
              {/* Photo de réception en premier (non visible sur le site) */}
              <ReferencePhotoField
                value={referencePhoto}
                onChange={setReferencePhoto}
              />
              <FormField
                control={form.control}
                name="actif"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                    <div className="space-y-0.5">
                      <FormLabel>Statut du produit</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        {field.value ? "Produit actif" : "Produit inactif"}
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className={`scale-125 ${
                          field.value ? "data-[state=checked]:bg-green-500" : ""
                        }`}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="nom"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Titre</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="flex gap-8 mt-10">
              <FormField
                control={form.control}
                name="prix"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prix</FormLabel>
                    <FormControl>
                      <div className="flex">
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          className="rounded-e-none"
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                        <span className="inline-flex items-center rounded-e-lg border border-input bg-background px-3 text-sm text-muted-foreground">
                          EUR
                        </span>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="prixReduit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prix réduit</FormLabel>
                    <FormControl>
                      <div className="flex">
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          className="rounded-e-none"
                          value={field.value || ""}
                          onChange={(e) => field.onChange(e.target.value)}
                          onBlur={field.onBlur}
                          name={field.name}
                        />
                        <span className="inline-flex items-center rounded-e-lg border border-input bg-background px-3 text-sm text-muted-foreground">
                          EUR
                        </span>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Collections : catégorie + mises en avant */}
            <FormField
              control={form.control}
              name="collections"
              render={({ field }) => (
                <FormItem>
                  <CollectionsPicker
                    collections={collections}
                    value={field.value || []}
                    onChange={field.onChange}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="images"
              render={({ field }) => (
                <FormItem className="mt-6">
                  <FormLabel>Images</FormLabel>
                  <FormControl>
                    <UploadImagesDeferred
                      value={field.value}
                      onChange={(urls) => field.onChange(urls)}
                      maxFiles={8}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Section Variantes : tailles, couleurs et stock */}
            <FormField
              control={form.control}
              name="variants"
              render={({ field }) => (
                <FormItem className="mt-8">
                  <VariantsEditor
                    value={field.value || []}
                    onChange={field.onChange}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              variant="ghost"
              size="lg"
              disabled={isSubmitting}
              className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground min-w-8 duration-200 ease-linear mt-20 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  {pendingImages.length > 0
                    ? "Upload des images..."
                    : "Enregistrement..."}
                </>
              ) : (
                "Enregistrer"
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};
