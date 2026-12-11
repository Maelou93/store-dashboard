"use client";
import { CollectionTypeFields, type CollectionKind } from "@/components/dashboard/collection-type-fields";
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
import { Textarea } from "@/components/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import z from "zod";

const collectionSchema = z.object({
  nom: z.string().min(3, {
    message: "Précisez un titre",
  }),
  description: z.string().optional(),
});

export const AddCollectionForm = () => {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  // Type et famille pré-remplis quand on vient de « + Ajouter dans Vêtements » (?type=…&parent=…).
  const searchParams = useSearchParams();
  const [kind, setKind] = useState<{ kind: CollectionKind; parentId: string | null }>(() => {
    const type = searchParams.get("type");
    const k: CollectionKind = type === "mise_en_avant" || type === "autre" ? type : "categorie";
    return { kind: k, parentId: k === "categorie" ? searchParams.get("parent") : null };
  });

  const form = useForm({
    resolver: zodResolver(collectionSchema),
    defaultValues: {
      nom: "",
      description: "",
    },
  });

  async function onSubmit(values: z.infer<typeof collectionSchema>) {
    setIsLoading(true);

    try {
      const collectionData = {
        ...values,
        type: kind.kind === "autre" ? null : kind.kind,
        parentId: kind.kind === "categorie" ? kind.parentId : null,
      };

      const response = await fetch("/api/collections", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(collectionData),
      });

      if (response.ok) {
        const newCollection = await response.json();
        form.reset();
        router.push("/collections");
      } else {
        const errorData = await response.json().catch(() => ({
          error: "Erreur lors de la création",
        }));
        console.error(
          "Erreur lors de la création:",
          response.status,
          errorData
        );
      }
    } catch (error) {
      console.error("General error:", error);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="w-full">
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="flex flex-col gap-6">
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
              {/* Type de collection et famille */}
              <CollectionTypeFields
                kind={kind.kind}
                parentId={kind.parentId}
                onChange={setKind}
              />
            </div>
            <Button
              type="submit"
              variant="ghost"
              size="lg"
              disabled={isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground min-w-8 duration-200 ease-linear mt-20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};
