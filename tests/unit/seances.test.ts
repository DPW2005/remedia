import { describe, expect, it } from "vitest";
import { StatutSeance } from "@prisma/client";
import {
  calculerFenetreGenerationSemaine,
  calculerOccurrencesCreneaux,
  detecterConflitSeance,
  filtrerOccurrencesNouvelles,
  getBornesSemaine,
  type CreneauPourGeneration,
} from "@/lib/services/seances.service";

const CRENEAUX_TEST: CreneauPourGeneration[] = [
  {
    id: "cr-lun",
    coursPlanifieId: "c-1",
    jourSemaine: 1, // Lundi
    heureDebut: "15:30",
    heureFin: "17:30",
    salle: "Salle A1",
  },
  {
    id: "cr-sam",
    coursPlanifieId: "c-1",
    jourSemaine: 6, // Samedi
    heureDebut: "08:00",
    heureFin: "10:00",
    salle: "Salle A1",
  },
];

describe("génération idempotente et conflits de séances", () => {
  it("génère les séances en respectant les heures propres à chaque jour", () => {
    // Semaine du lundi 2026-12-07 au dimanche 2026-12-13
    const occ = calculerOccurrencesCreneaux(CRENEAUX_TEST, "2026-12-07", "2026-12-13");
    expect(occ).toHaveLength(2);
    expect(occ[0]).toEqual({
      coursPlanifieId: "c-1",
      creneauSourceId: "cr-lun",
      dateIso: "2026-12-07",
      heureDebut: "15:30",
      heureFin: "17:30",
      salle: "Salle A1",
    });
    expect(occ[1]).toEqual({
      coursPlanifieId: "c-1",
      creneauSourceId: "cr-sam",
      dateIso: "2026-12-12",
      heureDebut: "08:00",
      heureFin: "10:00",
      salle: "Salle A1",
    });
  });

  it("ignore les séances déjà générées (idempotence)", () => {
    const occ = calculerOccurrencesCreneaux(CRENEAUX_TEST, "2026-12-07", "2026-12-13");
    const existantes = new Set(["c-1::cr-lun::2026-12-07"]);
    const nouvelles = filtrerOccurrencesNouvelles(occ, existantes);
    expect(nouvelles).toHaveLength(1);
    expect(nouvelles[0]?.dateIso).toBe("2026-12-12");
  });

  it("détecte les conflits lors du report d'une séance tout en ignorant les séances annulées", () => {
    const existantes = [
      {
        id: "s-1",
        dateIso: "2026-12-14",
        heureDebut: "15:30",
        heureFin: "17:30",
        salle: "Salle A1",
        statut: StatutSeance.PLANIFIEE,
        enseignantId: "ens-1",
        enseignantNomComplet: "TCHOUNKEU Marcel",
        classe: "3ème" as const,
        matiereNom: "Mathématiques",
      },
      {
        id: "s-annulee",
        dateIso: "2026-12-15",
        heureDebut: "15:30",
        heureFin: "17:30",
        salle: "Salle A1",
        statut: StatutSeance.ANNULEE,
        enseignantId: "ens-1",
        enseignantNomComplet: "TCHOUNKEU Marcel",
        classe: "3ème" as const,
        matiereNom: "Mathématiques",
      },
    ];

    const conflit = detecterConflitSeance(
      {
        excludeSeanceId: "s-autre",
        dateIso: "2026-12-14",
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle B1",
        statut: StatutSeance.REPORTEE,
        enseignantId: "ens-9",
        classe: "3èmeALL",
      },
      existantes,
    );
    expect(conflit.enConflit).toBe(true);

    const surCreneauAnnule = detecterConflitSeance(
      {
        excludeSeanceId: "s-autre",
        dateIso: "2026-12-15",
        heureDebut: "15:30",
        heureFin: "17:30",
        salle: "Salle A1",
        statut: StatutSeance.REPORTEE,
        enseignantId: "ens-1",
        classe: "3ème",
      },
      existantes,
    );
    expect(surCreneauAnnule.enConflit).toBe(false);
  });

  it("calcule correctement les bornes lundi..dimanche d'une semaine", () => {
    const bornes = getBornesSemaine("2026-12-11"); // Vendredi 11 déc 2026
    expect(bornes.lundiIso).toBe("2026-12-07");
    expect(bornes.samediIso).toBe("2026-12-12");
    expect(bornes.dimancheIso).toBe("2026-12-13");
    expect(bornes.joursDates).toHaveLength(7);
  });

  it("borne la génération hebdomadaire à l'intervalle de l'année scolaire", () => {
    expect(
      calculerFenetreGenerationSemaine({
        lundiIso: "2026-09-07",
        dimancheIso: "2026-09-13",
        anneeDebutIso: "2026-09-07",
        anneeFinIso: "2027-06-30",
      }),
    ).toEqual({ debutIso: "2026-09-07", finIso: "2026-09-13" });

    expect(
      calculerFenetreGenerationSemaine({
        lundiIso: "2026-08-31",
        dimancheIso: "2026-09-06",
        anneeDebutIso: "2026-09-07",
        anneeFinIso: "2027-06-30",
      }),
    ).toBeNull();

    expect(
      calculerFenetreGenerationSemaine({
        lundiIso: "2027-06-28",
        dimancheIso: "2027-07-04",
        anneeDebutIso: "2026-09-07",
        anneeFinIso: "2027-06-30",
      }),
    ).toEqual({ debutIso: "2027-06-28", finIso: "2027-06-30" });
  });
});
