"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

type Collection = {
  id: string;
  nom: string;
  slug: string;
  description?: string;
};

type MenuItem = {
  id: string;
  collectionSlug: string;
};

const menuSchema = z.object({
  menu_homme: z.array(
    z.object({
      id: z.string(),
      collectionSlug: z.string(),
    })
  ),
  menu_femme: z.array(
    z.object({
      id: z.string(),
      collectionSlug: z.string(),
    })
  ),
});

type MenuFormData = z.infer<typeof menuSchema>;

export default function MenuForm() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{
    category: "homme" | "femme";
    index: number;
  } | null>(null);

  const menuForm = useForm<MenuFormData>({
    resolver: zodResolver(menuSchema),
    defaultValues: {
      menu_homme: [],
      menu_femme: [],
    },
  });

  const loadCollections = useCallback(async () => {
    try {
      const response = await fetch("/api/collections");
      const data = await response.json();
      setCollections(data || []);
    } catch (error) {
      console.error("Erreur lors du chargement des collections:", error);
      toast.error("Erreur lors du chargement des collections", {
        position: "top-center",
      });
    }
  }, []);

  const loadConfigurations = useCallback(async () => {
    try {
      const response = await fetch("/api/site-config");
      const configs = await response.json();

      const configMap: Record<string, string> = {};
      configs.forEach((config: { key: string; value: string }) => {
        configMap[config.key] = config.value;
      });

      // Charger les menus depuis le format JSON stocké
      const menuHomme: MenuItem[] = configMap["menu_homme"]
        ? JSON.parse(configMap["menu_homme"])
        : [];
      const menuFemme: MenuItem[] = configMap["menu_femme"]
        ? JSON.parse(configMap["menu_femme"])
        : [];

      menuForm.reset({
        menu_homme: menuHomme,
        menu_femme: menuFemme,
      });
    } catch (error) {
      console.error("Erreur lors du chargement:", error);
      toast.error("Erreur lors du chargement des configurations", {
        position: "top-center",
      });
    } finally {
      setIsLoading(false);
    }
  }, [menuForm]);

  useEffect(() => {
    loadCollections();
    loadConfigurations();
  }, [loadCollections, loadConfigurations]);

  const generateId = () => {
    return `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  const addMenuItem = (category: "homme" | "femme") => {
    const currentItems = menuForm.getValues()[`menu_${category}`] || [];
    const newItem: MenuItem = {
      id: generateId(),
      collectionSlug: "",
    };
    menuForm.setValue(`menu_${category}`, [...currentItems, newItem]);
  };

  const removeMenuItem = (category: "homme" | "femme", index: number) => {
    const currentItems = menuForm.getValues()[`menu_${category}`] || [];
    const newItems = currentItems.filter((_, i) => i !== index);
    menuForm.setValue(`menu_${category}`, newItems);
    setIsDeleteModalOpen(false);
    setItemToDelete(null);
  };

  const updateMenuItem = (
    category: "homme" | "femme",
    index: number,
    collectionSlug: string
  ) => {
    const currentItems = [...(menuForm.getValues()[`menu_${category}`] || [])];
    currentItems[index] = {
      ...currentItems[index],
      collectionSlug,
    };
    menuForm.setValue(`menu_${category}`, currentItems);
  };

  const saveMenuSection = async (data: MenuFormData) => {
    try {
      setIsSaving(true);

      // Filtrer les items vides
      const menuHomme = data.menu_homme.filter((item) => item.collectionSlug);
      const menuFemme = data.menu_femme.filter((item) => item.collectionSlug);

      const configs = [
        {
          key: "menu_homme",
          value: JSON.stringify(menuHomme),
          type: "json",
          section: "menu",
          description: "Configuration du menu Homme",
        },
        {
          key: "menu_femme",
          value: JSON.stringify(menuFemme),
          type: "json",
          section: "menu",
          description: "Configuration du menu Femme",
        },
      ];

      const promises = configs.map(async (payload) => {
        const putResponse = await fetch(`/api/site-config/${payload.key}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!putResponse.ok) {
          return fetch(`/api/site-config`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        }

        return putResponse;
      });

      await Promise.all(promises);

      toast.success("Configuration du menu sauvegardée avec succès", {
        position: "top-center",
      });

      await loadConfigurations();
    } catch (error) {
      console.error("Erreur lors de la sauvegarde:", error);
      toast.error("Erreur lors de la sauvegarde", {
        position: "top-center",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const getCollectionName = (slug: string) => {
    const collection = collections.find((c) => c.slug === slug);
    return collection?.nom || slug;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="h-6 bg-gray-200 rounded w-1/3 animate-pulse"></div>
          <div className="h-4 bg-gray-200 rounded w-2/3 animate-pulse"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((j) => (
              <div key={j} className="space-y-2">
                <div className="h-4 bg-gray-200 rounded w-1/4 animate-pulse"></div>
                <div className="h-10 bg-gray-200 rounded animate-pulse"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Une section du menu (HOMME ou FEMME) : groupe de lignes dans un cadre blanc, style app.
  const renderSection = (
    category: "homme" | "femme",
    items: MenuItem[]
  ) => (
    <section className="space-y-2">
      <div className="px-1">
        <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
          Menu {category === "homme" ? "Homme" : "Femme"}
        </h2>
        <p className="text-xs text-neutral-400">
          Liens au format /{category}/&#123;collection&#125;
        </p>
      </div>
      <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-sm">
        {items.length === 0 && (
          <p className="px-4 py-5 text-center text-sm text-neutral-500">
            Aucun sous-menu pour l&apos;instant.
          </p>
        )}
        {items.map((item, index) => (
          <div key={item.id} className="flex items-center gap-2 px-3 py-2">
            <span className="w-6 shrink-0 text-center text-sm font-medium text-neutral-400 tabular-nums">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <Select
                value={item.collectionSlug || "none"}
                onValueChange={(value) =>
                  updateMenuItem(category, index, value === "none" ? "" : value)
                }
              >
                <SelectTrigger className="h-auto w-full border-0 px-2 py-1.5 text-base font-medium shadow-none focus-visible:ring-0 [&>span]:truncate">
                  <SelectValue placeholder="Choisir une collection" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Choisir une collection</SelectItem>
                  {collections.map((collection) => (
                    <SelectItem key={collection.id} value={collection.slug}>
                      {collection.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {item.collectionSlug && (
                <p className="truncate px-2 text-xs text-neutral-400">
                  /{category}/{item.collectionSlug}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label={`Supprimer le sous-menu ${index + 1}`}
              onClick={() => {
                setItemToDelete({ category, index });
                setIsDeleteModalOpen(true);
              }}
              className="grid size-10 shrink-0 place-items-center rounded-full text-neutral-400 hover:text-red-600 active:bg-red-50 active:text-red-600"
            >
              <Trash2 className="size-5" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => addMenuItem(category)}
          className="flex w-full items-center gap-2 px-4 py-3.5 text-left text-sm font-semibold text-neutral-900 active:bg-neutral-50"
        >
          <Plus className="size-5" />
          Ajouter un sous-menu
        </button>
      </div>
    </section>
  );

  return (
    <>
      <Form {...menuForm}>
        <form
          onSubmit={menuForm.handleSubmit(saveMenuSection)}
          className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-0"
        >
          <p className="px-1 text-sm text-neutral-500">
            Choisissez les collections affichées dans chaque menu du site.
          </p>

          <FormField
            control={menuForm.control}
            name="menu_homme"
            render={({ field }) => (
              <FormItem>
                {renderSection("homme", field.value || [])}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={menuForm.control}
            name="menu_femme"
            render={({ field }) => (
              <FormItem>
                {renderSection("femme", field.value || [])}
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Mobile : bouton fixé au-dessus de la barre du bas. Ordinateur : sous le formulaire. */}
          <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(68px+env(safe-area-inset-bottom))] max-md:z-20 max-md:bg-neutral-100/95 max-md:px-4 max-md:py-2 max-md:backdrop-blur">
            <Button
              type="submit"
              className="h-12 w-full cursor-pointer rounded-xl text-base"
              disabled={isSaving}
            >
              {isSaving ? "Enregistrement…" : "Enregistrer le menu"}
            </Button>
          </div>
        </form>
      </Form>

      {/* Modal de confirmation de suppression */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer le sous-menu</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-gray-600">
              Êtes-vous sûr de vouloir supprimer ce sous-menu ? Cette action est
              irréversible.
            </p>
            {itemToDelete && (
              <p className="text-sm text-muted-foreground mt-2">
                Sous-menu #{itemToDelete.index + 1} de la catégorie{" "}
                <strong>
                  {itemToDelete.category === "homme" ? "HOMME" : "FEMME"}
                </strong>
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsDeleteModalOpen(false);
                setItemToDelete(null);
              }}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (itemToDelete) {
                  removeMenuItem(itemToDelete.category, itemToDelete.index);
                }
              }}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Supprimer
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
