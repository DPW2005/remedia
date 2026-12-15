"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { verifierAnneeModifiable } from "@/lib/annee-scolaire";
import { enregistrerLog } from "@/lib/audit";
import { formaterClasseSpecialite, JOURS_SEMAINE } from "@/lib/constants";
import { classeVersLibelle, libelleVersClasse, NON_SUPPRIME, prisma } from "@/lib/prisma";
import { verifierConflitsCreneauEnBase } from "@/lib/services/creneaux.service";
import {
  coursPlanifieSchema,
  creneauSchema,
  departementSchema,
  enseignantSchema,
  matiereSchema,
} from "@/lib/validators/pedagogie";

export interface ResultatAction {
  ok: boolean;
  message?: string;
  erreur?: string;
}

function erreurInconnue(err: unknown): string {
  return err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
}

// ============================================================================
// DÉPARTEMENTS
// ============================================================================

export async function enregistrerDepartementAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = departementSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, nom, responsableId } = parsed.data;
    const respId = responsableId && responsableId !== "__aucun__" ? responsableId : null;

    if (respId) {
      const ens = await prisma.enseignant.findFirst({
        where: { id: respId, ...NON_SUPPRIME },
      });
      if (!ens) {
        return { ok: false, erreur: "L'enseignant responsable sélectionné est introuvable." };
      }
    }

    if (id) {
      const existant = await prisma.departement.findFirst({ where: { id, ...NON_SUPPRIME } });
      if (!existant) return { ok: false, erreur: "Département introuvable." };

      await prisma.departement.update({
        where: { id },
        data: { nom, responsableId: respId },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification du département « ${nom} »`,
        api: "enregistrerDepartementAction",
      });
      revalidatePath("/cours");
      return { ok: true, message: "Département mis à jour." };
    }

    const cree = await prisma.departement.create({
      data: { nom, responsableId: respId },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Création du département « ${cree.nom} »`,
      api: "enregistrerDepartementAction",
    });
    revalidatePath("/cours");
    return { ok: true, message: "Département créé." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerDepartementAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const dept = await prisma.departement.findFirst({ where: { id, ...NON_SUPPRIME } });
    if (!dept) return { ok: false, erreur: "Département introuvable." };

    const [nbEns, nbMat] = await Promise.all([
      prisma.enseignant.count({ where: { departementId: id, ...NON_SUPPRIME } }),
      prisma.matiere.count({ where: { departementId: id, ...NON_SUPPRIME } }),
    ]);

    if (nbEns > 0 || nbMat > 0) {
      return {
        ok: false,
        erreur: `Impossible de supprimer ce département : ${nbEns} enseignant(s) et ${nbMat} matière(s) y sont encore rattachés.`,
      };
    }

    await prisma.departement.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: user.id,
        lotSuppressionId: crypto.randomUUID(),
      },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille du département « ${dept.nom} »`,
      api: "supprimerDepartementAction",
    });
    revalidatePath("/cours");
    return { ok: true, message: "Département déplacé dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// ENSEIGNANTS
// ============================================================================

export async function enregistrerEnseignantAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = enseignantSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, nom, prenom, telephone, departementId } = parsed.data;
    const dept = await prisma.departement.findFirst({
      where: { id: departementId, ...NON_SUPPRIME },
    });
    if (!dept) return { ok: false, erreur: "Département introuvable." };

    const nomNormalise = nom.toUpperCase();

    if (id) {
      const existant = await prisma.enseignant.findFirst({ where: { id, ...NON_SUPPRIME } });
      if (!existant) return { ok: false, erreur: "Enseignant introuvable." };

      await prisma.enseignant.update({
        where: { id },
        data: { nom: nomNormalise, prenom, telephone, departementId },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification de l'enseignant « ${nomNormalise} ${prenom} »`,
        api: "enregistrerEnseignantAction",
      });
      revalidatePath("/cours");
      return { ok: true, message: "Enseignant mis à jour." };
    }

    await prisma.enseignant.create({
      data: { nom: nomNormalise, prenom, telephone, departementId },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Création de l'enseignant « ${nomNormalise} ${prenom} »`,
      api: "enregistrerEnseignantAction",
    });
    revalidatePath("/cours");
    return { ok: true, message: "Enseignant ajouté." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerEnseignantAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const ens = await prisma.enseignant.findFirst({ where: { id, ...NON_SUPPRIME } });
    if (!ens) return { ok: false, erreur: "Enseignant introuvable." };

    const nbCours = await prisma.coursPlanifie.count({
      where: { enseignantId: id, ...NON_SUPPRIME },
    });
    if (nbCours > 0) {
      return {
        ok: false,
        erreur: `Impossible de supprimer cet enseignant : il est affecté à ${nbCours} cours actif(s).`,
      };
    }

    await prisma.$transaction([
      prisma.departement.updateMany({
        where: { responsableId: id },
        data: { responsableId: null },
      }),
      prisma.enseignant.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          deletedBy: user.id,
          lotSuppressionId: crypto.randomUUID(),
        },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille de l'enseignant « ${ens.nom} ${ens.prenom} »`,
      api: "supprimerEnseignantAction",
    });
    revalidatePath("/cours");
    return { ok: true, message: "Enseignant déplacé dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// MATIÈRES
// ============================================================================

export async function enregistrerMatiereAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = matiereSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, nom, departementId, classe, specialite, coefficient, anneeScolaireId } =
      parsed.data;
    await verifierAnneeModifiable(anneeScolaireId, user.role);

    const classePrisma = libelleVersClasse(classe);
    const libelleClasse = formaterClasseSpecialite(classe, specialite);
    const doublon = await prisma.matiere.findFirst({
      where: {
        nom: { equals: nom, mode: "insensitive" },
        classe: classePrisma,
        specialite: specialite ? { equals: specialite, mode: "insensitive" } : null,
        anneeScolaireId,
        ...NON_SUPPRIME,
        ...(id ? { NOT: { id } } : {}),
      },
    });
    if (doublon) {
      return {
        ok: false,
        erreur: `La matière « ${nom} » existe déjà pour « ${libelleClasse} » sur cette année scolaire.`,
      };
    }

    if (id) {
      const existante = await prisma.matiere.findFirst({ where: { id, ...NON_SUPPRIME } });
      if (!existante) return { ok: false, erreur: "Matière introuvable." };

      await prisma.matiere.update({
        where: { id },
        data: { nom, departementId, classe: classePrisma, specialite, coefficient },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification de la matière « ${nom} (${libelleClasse}) »`,
        api: "enregistrerMatiereAction",
      });
      revalidatePath("/cours");
      revalidatePath("/emploi-du-temps");
      return { ok: true, message: "Matière mise à jour." };
    }

    await prisma.matiere.create({
      data: {
        nom,
        departementId,
        classe: classePrisma,
        specialite,
        coefficient,
        anneeScolaireId,
      },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Création de la matière « ${nom} (${libelleClasse}) »`,
      api: "enregistrerMatiereAction",
    });
    revalidatePath("/cours");
    revalidatePath("/emploi-du-temps");
    return { ok: true, message: "Matière créée." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerMatiereAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const mat = await prisma.matiere.findFirst({ where: { id, ...NON_SUPPRIME } });
    if (!mat) return { ok: false, erreur: "Matière introuvable." };

    await verifierAnneeModifiable(mat.anneeScolaireId, user.role);

    const nbCours = await prisma.coursPlanifie.count({
      where: { matiereId: id, ...NON_SUPPRIME },
    });
    if (nbCours > 0) {
      return {
        ok: false,
        erreur: `Impossible de supprimer cette matière : elle est utilisée par ${nbCours} cours planifié(s).`,
      };
    }

    await prisma.matiere.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: user.id,
        lotSuppressionId: crypto.randomUUID(),
      },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille de la matière « ${mat.nom} (${formaterClasseSpecialite(classeVersLibelle(mat.classe), mat.specialite)}) »`,
      api: "supprimerMatiereAction",
    });
    revalidatePath("/cours");
    return { ok: true, message: "Matière déplacée dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// COURS PLANIFIÉS
// ============================================================================

export async function enregistrerCoursPlanifieAction(
  donnees: unknown,
): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = coursPlanifieSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, matiereId, enseignantId, anneeScolaireId } = parsed.data;
    await verifierAnneeModifiable(anneeScolaireId, user.role);

    const [matiere, enseignant] = await Promise.all([
      prisma.matiere.findFirst({ where: { id: matiereId, ...NON_SUPPRIME } }),
      prisma.enseignant.findFirst({ where: { id: enseignantId, ...NON_SUPPRIME } }),
    ]);

    if (!matiere || matiere.anneeScolaireId !== anneeScolaireId) {
      return { ok: false, erreur: "Matière introuvable pour cette année scolaire." };
    }
    if (!enseignant) {
      return { ok: false, erreur: "Enseignant introuvable." };
    }

    const doublon = await prisma.coursPlanifie.findFirst({
      where: {
        matiereId,
        anneeScolaireId,
        ...NON_SUPPRIME,
        ...(id ? { NOT: { id } } : {}),
      },
    });
    if (doublon) {
      return {
        ok: false,
        erreur: `Un cours est déjà planifié pour « ${matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(matiere.classe), matiere.specialite)}) » cette année.`,
      };
    }

    if (id) {
      const existant = await prisma.coursPlanifie.findFirst({
        where: { id, ...NON_SUPPRIME },
        include: { creneaux: { where: NON_SUPPRIME } },
      });
      if (!existant) return { ok: false, erreur: "Cours introuvable." };

      // Si l'enseignant change, vérifier les conflits sur tous les créneaux existants du cours
      if (existant.enseignantId !== enseignantId && existant.creneaux.length > 0) {
        const { detecterConflitCreneau } = await import("@/lib/services/creneaux.service");
        const autresCreneaux = await prisma.creneauHoraire.findMany({
          where: {
            ...NON_SUPPRIME,
            coursPlanifieId: { not: id },
            coursPlanifie: { ...NON_SUPPRIME, anneeScolaireId },
          },
          include: {
            coursPlanifie: { include: { matiere: true, enseignant: true } },
          },
        });
        const existants = autresCreneaux.map((c) => ({
          id: c.id,
          coursPlanifieId: c.coursPlanifieId,
          jourSemaine: c.jourSemaine,
          heureDebut: c.heureDebut,
          heureFin: c.heureFin,
          salle: c.salle,
          enseignantId: c.coursPlanifie.enseignantId,
          enseignantNomComplet: `${c.coursPlanifie.enseignant.nom} ${c.coursPlanifie.enseignant.prenom}`,
          classe: classeVersLibelle(c.coursPlanifie.matiere.classe),
          specialite: c.coursPlanifie.matiere.specialite,
          matiereNom: c.coursPlanifie.matiere.nom,
        }));

        for (const cr of existant.creneaux) {
          const conflit = detecterConflitCreneau(
            {
              excludeCreneauId: cr.id,
              coursPlanifieId: id,
              jourSemaine: cr.jourSemaine,
              heureDebut: cr.heureDebut,
              heureFin: cr.heureFin,
              salle: cr.salle,
              enseignantId,
              classe: classeVersLibelle(matiere.classe),
              specialite: matiere.specialite,
            },
            existants,
          );
          if (conflit.enConflit) {
            return {
              ok: false,
              erreur: `Changement d'enseignant impossible : ${conflit.message}`,
            };
          }
        }
      }

      await prisma.coursPlanifie.update({
        where: { id },
        data: { matiereId, enseignantId },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification du cours « ${matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(matiere.classe), matiere.specialite)}) »`,
        api: "enregistrerCoursPlanifieAction",
      });
      revalidatePath("/cours");
      revalidatePath("/emploi-du-temps");
      return { ok: true, message: "Cours mis à jour." };
    }

    await prisma.coursPlanifie.create({
      data: { matiereId, enseignantId, anneeScolaireId },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Création du cours « ${matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(matiere.classe), matiere.specialite)}) » avec ${enseignant.nom} ${enseignant.prenom}`,
      api: "enregistrerCoursPlanifieAction",
    });
    revalidatePath("/cours");
    revalidatePath("/emploi-du-temps");
    return { ok: true, message: "Cours planifié créé." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerCoursPlanifieAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const cours = await prisma.coursPlanifie.findFirst({
      where: { id, ...NON_SUPPRIME },
      include: { matiere: true },
    });
    if (!cours) return { ok: false, erreur: "Cours introuvable." };

    await verifierAnneeModifiable(cours.anneeScolaireId, user.role);

    const maintenant = new Date();
    const lot = crypto.randomUUID();

    await prisma.$transaction([
      prisma.creneauHoraire.updateMany({
        where: { coursPlanifieId: id, ...NON_SUPPRIME },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
      prisma.coursPlanifie.update({
        where: { id },
        data: { deletedAt: maintenant, deletedBy: user.id, lotSuppressionId: lot },
      }),
    ]);

    await enregistrerLog({
      utilisateurId: user.id,
      message: `Mise à la corbeille du cours « ${cours.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(cours.matiere.classe), cours.matiere.specialite)}) » et de ses créneaux`,
      api: "supprimerCoursPlanifieAction",
    });
    revalidatePath("/cours");
    revalidatePath("/emploi-du-temps");
    return { ok: true, message: "Cours et créneaux associés déplacés dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

// ============================================================================
// CRÉNEAUX HORAIRES
// ============================================================================

export async function enregistrerCreneauAction(donnees: unknown): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:ecrire");
    const parsed = creneauSchema.safeParse(donnees);
    if (!parsed.success) {
      return { ok: false, erreur: parsed.error.issues[0]?.message ?? "Données invalides." };
    }

    const { id, coursPlanifieId, jourSemaine, heureDebut, heureFin, salle } = parsed.data;
    const cours = await prisma.coursPlanifie.findFirst({
      where: { id: coursPlanifieId, ...NON_SUPPRIME },
      include: { matiere: true },
    });
    if (!cours) return { ok: false, erreur: "Cours planifié introuvable." };

    await verifierAnneeModifiable(cours.anneeScolaireId, user.role);

    const salleNettoyee = salle?.trim() ? salle.trim() : null;
    const conflit = await verifierConflitsCreneauEnBase({
      excludeCreneauId: id,
      coursPlanifieId,
      jourSemaine,
      heureDebut,
      heureFin,
      salle: salleNettoyee,
    });

    if (conflit.enConflit) {
      return { ok: false, erreur: conflit.message };
    }

    const jourLibelle =
      JOURS_SEMAINE.find((j) => j.numero === jourSemaine)?.libelle ?? `Jour ${jourSemaine}`;

    if (id) {
      const existant = await prisma.creneauHoraire.findFirst({ where: { id, ...NON_SUPPRIME } });
      if (!existant) return { ok: false, erreur: "Créneau introuvable." };

      await prisma.creneauHoraire.update({
        where: { id },
        data: { jourSemaine, heureDebut, heureFin, salle: salleNettoyee },
      });
      await enregistrerLog({
        utilisateurId: user.id,
        message: `Modification du créneau ${jourLibelle} ${heureDebut}-${heureFin} pour « ${cours.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(cours.matiere.classe), cours.matiere.specialite)}) »`,
        api: "enregistrerCreneauAction",
      });
      revalidatePath("/cours");
      revalidatePath("/emploi-du-temps");
      return { ok: true, message: "Créneau horaire mis à jour." };
    }

    await prisma.creneauHoraire.create({
      data: {
        coursPlanifieId,
        jourSemaine,
        heureDebut,
        heureFin,
        salle: salleNettoyee,
      },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Ajout du créneau ${jourLibelle} ${heureDebut}-${heureFin} pour « ${cours.matiere.nom} (${formaterClasseSpecialite(classeVersLibelle(cours.matiere.classe), cours.matiere.specialite)}) »`,
      api: "enregistrerCreneauAction",
    });
    revalidatePath("/cours");
    revalidatePath("/emploi-du-temps");
    return { ok: true, message: "Créneau horaire ajouté." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}

export async function supprimerCreneauAction(id: string): Promise<ResultatAction> {
  try {
    const user = await exigerPermissionServeur("metier:supprimer");
    const cr = await prisma.creneauHoraire.findFirst({
      where: { id, ...NON_SUPPRIME },
      include: { coursPlanifie: { include: { matiere: true } } },
    });
    if (!cr) return { ok: false, erreur: "Créneau introuvable." };

    await verifierAnneeModifiable(cr.coursPlanifie.anneeScolaireId, user.role);

    await prisma.creneauHoraire.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: user.id,
        lotSuppressionId: crypto.randomUUID(),
      },
    });
    await enregistrerLog({
      utilisateurId: user.id,
      message: `Suppression du créneau ${cr.heureDebut}-${cr.heureFin} de « ${cr.coursPlanifie.matiere.nom} »`,
      api: "supprimerCreneauAction",
    });
    revalidatePath("/cours");
    revalidatePath("/emploi-du-temps");
    return { ok: true, message: "Créneau déplacé dans la corbeille." };
  } catch (err) {
    return { ok: false, erreur: erreurInconnue(err) };
  }
}
