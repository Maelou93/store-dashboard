"use client";

import {
  ColumnDef,
  ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
  VisibilityState,
} from "@tanstack/react-table";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Collection } from "@/types/product";
import {
  IconChevronDown,
  IconDots,
  IconEdit,
  IconTrash,
  IconChevronRight,
  IconPlus,
} from "@tabler/icons-react";
import Link from "next/link";
import { groupCollections } from "./collections-picker";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const createColumns = (
  handleEdit: (collection: Collection) => void,
  handleDelete: (collection: Collection) => void
): ColumnDef<Collection>[] => [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
        className="translate-y-[2px]"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
        className="translate-y-[2px]"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "nom",
    header: "Nom",
    cell: ({ row }) => (
      <div className="max-w-[500px] truncate font-medium">
        {row.getValue("nom")}
      </div>
    ),
  },
  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => {
      const collection = row.original;

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="flex h-8 w-8 p-0 data-[state=open]:bg-muted"
            >
              <IconDots className="h-4 w-4" />
              <span className="sr-only">Open menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[160px]">
            <DropdownMenuItem onClick={() => handleEdit(collection)}>
              <IconEdit className="mr-2 h-4 w-4" />
              Modifier
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => handleDelete(collection)}
              className="text-red-600"
            >
              <IconTrash className="mr-2 h-4 w-4" />
              Supprimer
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

interface CollectionsTableProps {
  data: Collection[];
}

export function CollectionsTable({ data }: CollectionsTableProps) {
  const router = useRouter();
  const [rowSelection, setRowSelection] = React.useState({});
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [collectionToDelete, setCollectionToDelete] =
    React.useState<Collection | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const handleEdit = (collection: Collection) => {
    router.push(`/collections/${collection.id}`);
  };

  const handleDelete = (collection: Collection) => {
    setCollectionToDelete(collection);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!collectionToDelete) return;

    setIsDeleting(true);
    try {
      const response = await fetch(
        `/api/collections/modifier/${collectionToDelete.id}`,
        {
          method: "DELETE",
        }
      );

      // Récupérer le texte brut de la réponse d'abord
      const responseText = await response.text();

      if (response.ok) {
        // Essayer de parser le JSON seulement si on a une réponse
        if (responseText.trim()) {
          try {
            JSON.parse(responseText);
          } catch (parseError) {
            console.warn("Could not parse response as JSON:", parseError);
          }
        }

        toast.success("Collection supprimée avec succès", {
          position: "top-center",
        });
        router.refresh();
        setIsDeleteDialogOpen(false);
        setCollectionToDelete(null);
      } else {
        // Essayer de parser l'erreur seulement si on a une réponse
        let errorData = { error: "Erreur inconnue" };
        if (responseText.trim()) {
          try {
            errorData = JSON.parse(responseText);
          } catch (parseError) {
            console.warn("Could not parse error response as JSON:", parseError);
            errorData = {
              error: responseText || "Erreur lors de la suppression",
            };
          }
        }

        console.error("Erreur lors de la suppression:", errorData);
        toast.error(
          errorData.error || "Erreur lors de la suppression de la collection"
        );
      }
    } catch (error) {
      console.error("Network or other error:", error);
      toast.error("Erreur de connexion lors de la suppression");
    } finally {
      setIsDeleting(false);
    }
  };

  const cancelDelete = () => {
    setIsDeleteDialogOpen(false);
    setCollectionToDelete(null);
  };

  const columns = React.useMemo(
    () => createColumns(handleEdit, handleDelete),
    [handleEdit, handleDelete]
  );

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  // Sur mobile : toutes les collections (filtrées par la recherche), rangées par type.
  const mobileGroups = (() => {
    const rows = table.getFilteredRowModel().rows.map((r) => r.original);
    return { ...groupCollections(rows), total: rows.length };
  })();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex flex-1 items-center space-x-2">
          <Input
            placeholder="Filtrer les collections..."
            value={(table.getColumn("nom")?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn("nom")?.setFilterValue(event.target.value)
            }
            className="h-8 w-[150px] lg:w-[250px] max-md:h-12 max-md:w-full max-md:rounded-xl max-md:border-0 max-md:bg-white max-md:text-base max-md:shadow-sm"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto hidden h-8 lg:flex"
            >
              <IconChevronDown className="ml-2 h-4 w-4" />
              Colonnes
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[150px]">
            {table
              .getAllColumns()
              .filter(
                (column) =>
                  typeof column.accessorFn !== "undefined" &&
                  column.getCanHide()
              )
              .map((column) => {
                return (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id}
                  </DropdownMenuCheckboxItem>
                );
              })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {/* Mobile : collections rangées par type (Genre, Catégories par famille, Mises en avant).
          Toucher une ligne ouvre la collection ; « + Ajouter » crée directement au bon endroit. */}
      <div className="space-y-6 md:hidden">
        {mobileGroups.total === 0 && (
          <p className="py-10 text-center text-neutral-500">Aucune collection trouvée.</p>
        )}

        {mobileGroups.others.length > 0 && (
          <MobileSection title="Genre">
            <MobileGroup>
              {mobileGroups.others.map((c) => (
                <MobileRow key={c.id} collection={c} onEdit={handleEdit} onDelete={handleDelete} />
              ))}
            </MobileGroup>
          </MobileSection>
        )}

        {mobileGroups.families.length > 0 && (
          <MobileSection title="Catégories">
            <div className="space-y-3">
              {mobileGroups.families.map(({ family, children }) => (
                <MobileGroup key={family.id}>
                  <MobileRow
                    collection={family}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    hint={children.length ? `${children.length} sous-catégorie${children.length > 1 ? "s" : ""}` : "Famille"}
                    strong
                  />
                  {children.map((c) => (
                    <MobileRow key={c.id} collection={c} onEdit={handleEdit} onDelete={handleDelete} indent />
                  ))}
                  <AddRow
                    href={`/collections/ajouter?type=categorie&parent=${family.id}`}
                    label={`Ajouter dans ${family.nom}`}
                  />
                </MobileGroup>
              ))}
              <MobileGroup>
                <AddRow href="/collections/ajouter?type=categorie" label="Nouvelle famille" />
              </MobileGroup>
            </div>
          </MobileSection>
        )}

        <MobileSection title="Mises en avant">
          <MobileGroup>
            {mobileGroups.highlights.map((c) => (
              <MobileRow key={c.id} collection={c} onEdit={handleEdit} onDelete={handleDelete} />
            ))}
            <AddRow href="/collections/ajouter?type=mise_en_avant" label="Ajouter une mise en avant" />
          </MobileGroup>
        </MobileSection>
      </div>

      <div className="rounded-md border bg-white dark:bg-card shadow-sm max-md:hidden">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} colSpan={header.colSpan}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-gray-500 dark:text-gray-400"
                >
                  Aucune collection trouvée.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between px-2 max-md:hidden">
        <div className="flex-1 text-sm text-gray-700 dark:text-gray-300 max-md:hidden">
          {table.getFilteredSelectedRowModel().rows.length} sur{" "}
          {table.getFilteredRowModel().rows.length} ligne(s) sélectionnée(s).
        </div>
        <div className="flex items-center space-x-6 lg:space-x-8">
          <div className="flex items-center space-x-2 max-md:hidden">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Lignes par page
            </p>
            <Select
              value={`${table.getState().pagination.pageSize}`}
              onValueChange={(value) => {
                table.setPageSize(Number(value));
              }}
            >
              <SelectTrigger className="h-8 w-[70px]">
                <SelectValue
                  placeholder={table.getState().pagination.pageSize}
                />
              </SelectTrigger>
              <SelectContent side="top">
                {[10, 20, 30, 40, 50].map((pageSize) => (
                  <SelectItem key={pageSize} value={`${pageSize}`}>
                    {pageSize}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex w-[100px] items-center justify-center text-sm font-medium text-gray-700 dark:text-gray-300">
            Page {table.getState().pagination.pageIndex + 1} sur{" "}
            {table.getPageCount()}
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              className="hidden h-8 w-8 p-0 lg:flex"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Go to first page</span>
              <IconChevronDown className="h-4 w-4 rotate-90" />
            </Button>
            <Button
              variant="outline"
              className="h-8 w-8 p-0"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Go to previous page</span>
              <IconChevronDown className="h-4 w-4 rotate-90" />
            </Button>
            <Button
              variant="outline"
              className="h-8 w-8 p-0"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Go to next page</span>
              <IconChevronDown className="h-4 w-4 -rotate-90" />
            </Button>
            <Button
              variant="outline"
              className="hidden h-8 w-8 p-0 lg:flex"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Go to last page</span>
              <IconChevronDown className="h-4 w-4 -rotate-90" />
            </Button>
          </div>
        </div>
      </div>

      {/* Dialog de confirmation de suppression */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer la collection</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir supprimer la collection &ldquo;
              <span className="font-semibold">{collectionToDelete?.nom}</span>
              &rdquo; ? Cette action est irréversible et supprimera également
              tous les produits associés à cette collection.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={cancelDelete}
              disabled={isDeleting}
            >
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Suppression...
                </>
              ) : (
                <>
                  <IconTrash className="mr-2 h-4 w-4" />
                  Supprimer
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Liste mobile rangée par type ──────────────────────────────────────────

function MobileSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-xs font-semibold tracking-wide text-neutral-500 uppercase">{title}</h2>
      {children}
    </section>
  );
}

function MobileGroup({ children }: { children: React.ReactNode }) {
  return <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-sm">{children}</div>;
}

function MobileRow({
  collection,
  onEdit,
  onDelete,
  hint,
  strong = false,
  indent = false,
}: {
  collection: Collection;
  onEdit: (c: Collection) => void;
  onDelete: (c: Collection) => void;
  hint?: string;
  strong?: boolean;
  indent?: boolean;
}) {
  return (
    <div className={`flex items-center gap-1 py-1 pr-1 ${indent ? "pl-8" : "pl-4"}`}>
      <button
        type="button"
        onClick={() => onEdit(collection)}
        className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left active:opacity-60"
      >
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${strong ? "font-semibold" : "font-medium"}`}>{collection.nom}</span>
          {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
        </span>
        <IconChevronRight className="size-4 shrink-0 text-neutral-300" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(collection)}
        aria-label={`Supprimer ${collection.nom}`}
        className="grid size-10 shrink-0 place-items-center rounded-full text-neutral-300 active:bg-red-50 active:text-red-600"
      >
        <IconTrash className="size-5" />
      </button>
    </div>
  );
}

function AddRow({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-neutral-700 active:bg-neutral-50">
      <IconPlus className="size-4" />
      {label}
    </Link>
  );
}
