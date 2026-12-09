"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Role } from "@prisma/client";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  creerUtilisateurAction,
  modifierUtilisateurAction,
  reinitialiserMotDePasseAction,
  supprimerUtilisateurAction,
} from "@/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, SortableHeader } from "@/components/ui/data-table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface UtilisateurAdminDto {
  id: string;
  nom: string;
  prenom: string;
  identifiant: string;
  role: Role;
  actif: boolean;
  doitChangerMotDePasse: boolean;
  derniereConnexionFr: string | null;
  estVerrouille: boolean;
}

export function UtilisateursWorkspace({
  utilisateurs,
  peutGerer,
  utilisateurCourantId,
}: {
  utilisateurs: UtilisateurAdminDto[];
  peutGerer: boolean;
  utilisateurCourantId: string;
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();

  // Création / Édition
  const [modalOuverte, setModalOuverte] = useState(false);
  const [userEdit, setUserEdit] = useState<UtilisateurAdminDto | null>(null);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [identifiant, setIdentifiant] = useState("");
  const [role, setRole] = useState<Role>(Role.UTILISATEUR);
  const [actif, setActif] = useState(true);
  const [mdpInitial, setMdpInitial] = useState("");
  const [forcerMdp, setForcerMdp] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  // Reset MDP
  const [userReset, setUserReset] = useState<UtilisateurAdminDto | null>(null);
  const [nouveauMdp, setNouveauMdp] = useState("");
  const [forcerChangementReset, setForcerChangementReset] = useState(true);
  const [erreurReset, setErreurReset] = useState<string | null>(null);

  // Suppression
  const [userSupp, setUserSupp] = useState<UtilisateurAdminDto | null>(null);

  function ouvrirCreation() {
    setUserEdit(null);
    setNom("");
    setPrenom("");
    setIdentifiant("");
    setRole(Role.UTILISATEUR);
    setActif(true);
    setMdpInitial("");
    setForcerMdp(true);
    setErreur(null);
    setModalOuverte(true);
  }

  function ouvrirEdition(u: UtilisateurAdminDto) {
    setUserEdit(u);
    setNom(u.nom);
    setPrenom(u.prenom);
    setIdentifiant(u.identifiant);
    setRole(u.role);
    setActif(u.actif);
    setErreur(null);
    setModalOuverte(true);
  }

  function soumettreUser(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      const res = userEdit
        ? await modifierUtilisateurAction({
            id: userEdit.id,
            nom,
            prenom,
            role,
            actif,
          })
        : await creerUtilisateurAction({
            nom,
            prenom,
            identifiant,
            role,
            motDePasseInitial: mdpInitial,
            actif,
            doitChangerMotDePasse: forcerMdp,
          });
      if (!res.ok) {
        setErreur(res.erreur ?? "Opération impossible.");
        return;
      }
      toast.success(res.message);
      setModalOuverte(false);
      router.refresh();
    });
  }

  function soumettreReset(e: React.FormEvent) {
    e.preventDefault();
    if (!userReset) return;
    setErreurReset(null);
    startTransition(async () => {
      const res = await reinitialiserMotDePasseAction({
        id: userReset.id,
        nouveauMotDePasse: nouveauMdp,
        forcerChangement: forcerChangementReset,
      });
      if (!res.ok) {
        setErreurReset(res.erreur ?? "Réinitialisation impossible.");
        return;
      }
      toast.success(res.message);
      setUserReset(null);
      router.refresh();
    });
  }

  function confirmerSuppression() {
    if (!userSupp) return;
    startTransition(async () => {
      const res = await supprimerUtilisateurAction(userSupp.id);
      if (!res.ok) {
        toast.error(res.erreur ?? "Suppression impossible.");
        return;
      }
      toast.success(res.message);
      setUserSupp(null);
      router.refresh();
    });
  }

  const columns = useMemo<ColumnDef<UtilisateurAdminDto>[]>(
    () => [
      {
        accessorFn: (r) => `${r.nom} ${r.prenom}`,
        id: "nomComplet",
        header: ({ column }) => (
          <SortableHeader
            label="Nom & Prénom"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium">
              {row.original.nom} {row.original.prenom}
            </p>
            <p className="text-xs text-muted-foreground">@{row.original.identifiant}</p>
          </div>
        ),
      },
      {
        accessorKey: "role",
        header: "Rôle",
        cell: ({ row }) => <Badge variant="outline">{row.original.role}</Badge>,
      },
      {
        accessorKey: "actif",
        header: "Statut",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            <Badge variant={row.original.actif ? "success" : "destructive"}>
              {row.original.actif ? "Actif" : "Désactivé"}
            </Badge>
            {row.original.estVerrouille && <Badge variant="warning">Verrouillé</Badge>}
            {row.original.doitChangerMotDePasse && (
              <Badge variant="secondary">MDP à changer</Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "derniereConnexionFr",
        header: "Dernière connexion",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.derniereConnexionFr ?? "Jamais"}
          </span>
        ),
      },
      ...(peutGerer
        ? [
            {
              id: "actions",
              header: "Actions",
              cell: ({ row }) => {
                const u = row.original;
                return (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Modifier ${u.identifiant}`}
                      onClick={() => ouvrirEdition(u)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Réinitialiser le mot de passe de ${u.identifiant}`}
                      onClick={() => {
                        setUserReset(u);
                        setNouveauMdp("");
                        setForcerChangementReset(true);
                        setErreurReset(null);
                      }}
                    >
                      <KeyRound className="h-4 w-4" />
                    </Button>
                    {u.id !== utilisateurCourantId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Supprimer ${u.identifiant}`}
                        onClick={() => setUserSupp(u)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                );
              },
            } satisfies ColumnDef<UtilisateurAdminDto>,
          ]
        : []),
    ],
    [peutGerer, utilisateurCourantId],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Utilisateurs</h1>
          <p className="text-sm text-muted-foreground">
            {peutGerer
              ? "Création, modification, désactivation, suppression et réinitialisation de mot de passe."
              : "Consultation en lecture seule réservée au rôle Délégué."}
          </p>
        </div>
        <Badge variant={peutGerer ? "default" : "secondary"}>
          {peutGerer ? "Administrateur" : "Lecture seule"}
        </Badge>
      </div>

      <DataTable
        columns={columns}
        data={utilisateurs}
        searchPlaceholder="Rechercher un utilisateur..."
        toolbarExtra={
          peutGerer ? (
            <Button type="button" onClick={ouvrirCreation}>
              <Plus className="h-4 w-4" />
              Nouvel utilisateur
            </Button>
          ) : undefined
        }
      />

      {/* Modal Création / Édition */}
      <Dialog open={modalOuverte} onOpenChange={setModalOuverte}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {userEdit ? `Modifier @${userEdit.identifiant}` : "Nouvel utilisateur"}
            </DialogTitle>
            <DialogDescription>
              Accès réservé aux membres de la CCRN et de la COMTI.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreUser} className="space-y-4">
            {erreur && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreur}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-nom">Nom</Label>
                <Input id="u-nom" value={nom} onChange={(e) => setNom(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-prenom">Prénom</Label>
                <Input
                  id="u-prenom"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  required
                />
              </div>
            </div>
            {!userEdit && (
              <div className="space-y-1.5">
                <Label htmlFor="u-id">Identifiant de connexion</Label>
                <Input
                  id="u-id"
                  value={identifiant}
                  onChange={(e) => setIdentifiant(e.target.value)}
                  placeholder="Ex. j.mbarga"
                  required
                />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-role">Rôle</Label>
                <select
                  id="u-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                >
                  <option value={Role.UTILISATEUR}>UTILISATEUR (membre CCRN)</option>
                  <option value={Role.DELEGUE}>DELEGUE (lecture admin + rapports)</option>
                  <option value={Role.ADMIN}>ADMIN (tous les droits)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={actif}
                    onChange={(e) => setActif(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Compte actif
                </label>
              </div>
            </div>
            {!userEdit && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="u-mdp">Mot de passe initial</Label>
                  <Input
                    id="u-mdp"
                    type="password"
                    value={mdpInitial}
                    onChange={(e) => setMdpInitial(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Min. 8 caractères, 1 majuscule, 1 minuscule, 1 chiffre.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={forcerMdp}
                    onChange={(e) => setForcerMdp(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Exiger un changement de mot de passe à la première connexion
                </label>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOuverte(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                {enCours ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Réinitialisation MDP */}
      <Dialog open={Boolean(userReset)} onOpenChange={(o) => !o && setUserReset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Réinitialiser le mot de passe</DialogTitle>
            <DialogDescription>
              Compte : @{userReset?.identifiant}. Toutes ses sessions actives seront révoquées.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={soumettreReset} className="space-y-4">
            {erreurReset && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {erreurReset}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="u-new-mdp">Nouveau mot de passe temporaire</Label>
              <Input
                id="u-new-mdp"
                type="password"
                value={nouveauMdp}
                onChange={(e) => setNouveauMdp(e.target.value)}
                required
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={forcerChangementReset}
                onChange={(e) => setForcerChangementReset(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Forcer le changement à la prochaine connexion
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUserReset(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={enCours}>
                Réinitialiser
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression */}
      <Dialog open={Boolean(userSupp)} onOpenChange={(o) => !o && setUserSupp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer le compte utilisateur</DialogTitle>
            <DialogDescription>
              Supprimer définitivement @{userSupp?.identifiant} ({userSupp?.nom} {userSupp?.prenom}
              ) ? Les journaux historiques resteront conservés.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setUserSupp(null)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={enCours}
              onClick={confirmerSuppression}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
