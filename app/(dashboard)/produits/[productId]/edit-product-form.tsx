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
import { Collection, TypeProduct } from "@/types/product";
import { uploadFiles } from "@/utils/uploadthing";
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
import { toast } from "sonner";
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

export const EditProductForm = ({ product }: { product: TypeProduct }) => {
  const router = useRouter();
  const { pendingImages, clearPendingImages, resetAll } = useImageUploadStore();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [referencePhoto, setReferencePhoto] = useState<ReferencePhoto>(
    product.imageReference ?? null
  );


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
      actif: true,
      collections: [],
      images: [],
      variants: [],
    },
  });

  // Réinitialiser le formulaire avec les données du produit
  useEffect(() => {
    if (product) {
      // Clean the store when starting to edit a product
      resetAll();

      form.reset({
        nom: product.nom || "",
        description: product.description || "",
        prix: product.prix ? String(product.prix) : "",
        prixReduit: product.prixReduit ? String(product.prixReduit) : "",
        actif: product.actif,
        collections: product.collections?.map((pc) => pc.collection.nom) || [],
        images: product.images || [],
        variants:
          product.variants?.map((variant) => ({
            taille: variant.taille || undefined,
            couleur: variant.couleur || undefined,
            couleurHex: variant.couleurHex || undefined,
            prix: variant.prix ? String(variant.prix) : "",
            quantity: variant.quantity ? String(variant.quantity) : "",
            stockZeroEnabled: variant.stockZeroEnabled || false,
            sku: variant.sku || undefined,
          })) || [],
      });
    }
  }, [product, form, resetAll]);


  async function onSubmit(values: z.infer<typeof productSchema>) {
    setIsSubmitting(true);

    try {
      let imageUrls = values.images || [];

      // Upload pending images if there are any
      if (pendingImages.length > 0) {
        try {
          const uploadedImages = await uploadFiles("imageUploader", {
            files: pendingImages.map((img) => img.file),
          });

          if (uploadedImages && uploadedImages.length > 0) {
            const newImageUrls = uploadedImages.map((img) => img.url);
            // Add new uploaded images to existing ones
            imageUrls = [...imageUrls, ...newImageUrls];
            console.log("Images uploaded successfully:", newImageUrls);
          }
        } catch (uploadError) {
          console.error("Error uploading images:", uploadError);
          toast.error("Erreur lors de l'upload des images");
          // Continue without new images if upload fails
        }
      }

      const productData = {
        ...values,
        images: imageUrls,
        imageReference: await resolveReferencePhoto(referencePhoto),
      };

      console.log("Sending product data:", productData);

      const response = await fetch(`/api/produits/modifier/${product.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(productData),
      });

      console.log("Response status:", response.status);

      if (response.ok) {
        const updatedProduct = await response.json();
        console.log("Produit modifié:", updatedProduct);

        // Clear pending images after successful update
        clearPendingImages();

        // Update the form with the new image URLs
        form.setValue("images", imageUrls);

        toast.success("Produit modifié avec succès", {
          position: "top-center",
        });
        router.push("/produits");
      } else {
        const errorData = await response.json();
        console.error("API Error:", errorData);
        console.error(
          "Erreur lors de la modification:",
          response.status,
          errorData
        );
        toast.error("Erreur lors de la modification");
      }
    } catch (error) {
      console.error("General error:", error);
      toast.error("Erreur lors de la modification");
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
                    : "Modification..."}
                </>
              ) : (
                "Modifier"
              )}
            </Button>
          </form>
        </Form>

        </CardContent>
    </Card>
  );
};
