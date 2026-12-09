"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  purgerCorbeilleAction,
  restaurerElementCorbeilleAction,
  supprimerDefinitivementCorbeilleAction,
} from "@/actions/corbeille";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ElementCorbeilleDto } from "@/lib/services/corbeille.service";

export function CorbeilleWorkspace({
  elements,
  conservationJours,
  peutGerer,
}: {
  elements: ElementCorbeilleDto[];
  conservationJours: number;
  peutGerer: boolean;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [filtreType, setFiltreType] = useState("TOUS");
  const [recherche, setRecherche] = useState("");
  const [aDetruire, setADetruire] = useState<ElementCorbeilleDto | null>(null);

  const typesDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    for (const el of elements) map.set(el.type, el.typeLibelle);
    return Array.from(map.entries());
  }, [elements]);

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return elements.filter((el) => {
      if (filtreType !== "TOUS" && el.type !== filtreType) return false;
      if (
        q &&
        !el.libelle.toLowerCase().includes(q) &&
        !el.typeLibelle.toLowerCase().includes(q) &&
        !el.auteur.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [elements, filtreType, recherche]);

  function restaurer(el: ElementCorbeilleDto) {
    startTransition(async () => {
      const res = await restaurerElementCorbeilleAction(el.type, el.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Restauration impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function confirmerDestruction() {
    if (!aDetruire) return;
    startTransition(async () => {
      const res = await supprimerDefinitivementCorbeilleAction(
        aDetruire.type,
        aDetruire.id,
      );
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression définitive impossible.");
        return;
      }
      toast.success(res.message);
      setADetruire(null);
      router.refresh();
    });
  }

  function purgerExpirations() {
    startTransition(async () => {
      const res = await purgerCorbeilleAction();
      if (!res.ok) {
        toast.error(res.erreur ?? "Purge impossible.");
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Corbeille</h1>
          <p className="text-sm text-muted-foreground">
            {peutGerer
              ? `Restauration possible pendant ${conservationJours} jours (gère les dépendances supprimées en lot).`
              : "Consultation en lecture seule réservée au rôle Délégué."}
          </p>
        </div>
        {peutGerer && (
          <Button type="button" variant="outline" disabled={enCours} onClick={purgerExpirations}>
            <Trash2 className="h-4 w-4" />
            Purger les éléments expirés
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Rechercher dans la corbeille..."
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          className="max-w-xs"
        />
        <select
          aria-label="Filtrer par type"
          value={filtreType}
          onChange={(e) => setFiltreType(e.target.value)}
          className="h-10 rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="TOUS">Tous les types ({elements.length})</option>
          {typesDisponibles.map(([val, lab]) => (
            <option key={val} value={val}>
              {lab}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Éléments supprimés ({filtres.length})</CardTitle>
          <CardDescription>Classés du plus récemment supprimé au plus ancien</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Élément</TableHead>
                <TableHead>Auteur</TableHead>
                <TableHead>Supprimé le</TableHead>
                <TableHead>Expiration</TableHead>
                {peutGerer && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtres.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={peutGerer ? 6 : 5}
                    className="h-20 text-center text-muted-foreground"
                  >
                    La corbeille est vide.
                  </TableCell>
                </TableRow>
              ) : (
                filtres.map((el) => (
                  <TableRow key={`${el.type}-${el.id}`}>
                    <TableCell>
                      <Badge variant="outline">{el.typeLibelle}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">{el.libelle}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{el.auteur}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{el.deletedAtFr}</TableCell>
                    <TableCell>
                      <Badge variant={el.joursRestants <= 3 ? "warning" : "secondary"}>
                        {el.joursRestants} j restant(s)
                      </Badge>
                    </TableCell>
                    {peutGerer && (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={enCours}
                            onClick={() => restaurer(el)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restaurer
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Supprimer définitivement"
                            disabled={enCours}
                            onClick={() => setADetruire(el)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={Boolean(aDetruire)} onOpenChange={(o) => !o && setADetruire(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suppression définitive irréversible</DialogTitle>
            <DialogDescription>
              Supprimer définitivement « {aDetruire?.libelle} » ({aDetruire?.typeLibelle}) de la
              base de données ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setADetruire(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={enCours}
              onClick={confirmerDestruction}
            >
              Supprimer définitivement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
