import { describe, expect, it } from "vitest";
import {
  detecterConflitCreneau,
  type CreneauExistantPourControle,
} from "@/lib/services/creneaux.service";

const EXISTANTS: CreneauExistantPourControle[] = [
  {
    id: "cr-1",
    coursPlanifieId: "cours-1",
    jourSemaine: 1,
    heureDebut: "15:30",
    heureFin: "17:30",
    salle: "Salle A1",
    enseignantId: "ens-1",
    enseignantNomComplet: "TCHOUNKEU Marcel",
    classe: "3ème",
    matiereNom: "Mathématiques",
  },
  {
    id: "cr-2",
    coursPlanifieId: "cours-2",
    jourSemaine: 2,
    heureDebut: "15:30",
    heureFin: "17:30",
    salle: "Salle B1",
    enseignantId: "ens-2",
    enseignantNomComplet: "KAMGA Valérie",
    classe: "PS",
    matiereNom: "Physique-Chimie",
  },
];

describe("contrôle anti-chevauchement des créneaux horaires", () => {
  it("bloque un chevauchement pour le même enseignant sur une autre classe", () => {
    const res = detecterConflitCreneau(
      {
        coursPlanifieId: "cours-3",
        jourSemaine: 1,
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle C2",
        enseignantId: "ens-1",
        classe: "TS",
      },
      EXISTANTS,
    );
    expect(res.enConflit).toBe(true);
    expect(res.type).toBe("ENSEIGNANT");
    expect(res.message).toContain("TCHOUNKEU Marcel");
  });

  it("bloque un chevauchement sur le tronc commun (3ème et 3èmeALL, PS et PC)", () => {
    const res3e = detecterConflitCreneau(
      {
        coursPlanifieId: "cours-4",
        jourSemaine: 1,
        heureDebut: "15:00",
        heureFin: "16:30",
        salle: "Salle B2",
        enseignantId: "ens-9",
        classe: "3èmeALL",
      },
      EXISTANTS,
    );
    expect(res3e.enConflit).toBe(true);
    expect(res3e.type).toBe("CLASSE");
    expect(res3e.message).toContain("tronc commun");

    const resPs = detecterConflitCreneau(
      {
        coursPlanifieId: "cours-5",
        jourSemaine: 2,
        heureDebut: "16:00",
        heureFin: "17:00",
        salle: "Salle B3",
        enseignantId: "ens-9",
        classe: "PC",
      },
      EXISTANTS,
    );
    expect(resPs.enConflit).toBe(true);
    expect(resPs.type).toBe("CLASSE");
  });

  it("bloque un conflit de salle même avec un enseignant et une classe différents", () => {
    const res = detecterConflitCreneau(
      {
        coursPlanifieId: "cours-6",
        jourSemaine: 1,
        heureDebut: "15:30",
        heureFin: "17:00",
        salle: "  salle a1 ",
        enseignantId: "ens-9",
        classe: "TD",
      },
      EXISTANTS,
    );
    expect(res.enConflit).toBe(true);
    expect(res.type).toBe("SALLE");
  });

  it("autorise les créneaux contigus, les jours différents et les salles vides", () => {
    const contigu = detecterConflitCreneau(
      {
        coursPlanifieId: "cours-7",
        jourSemaine: 1,
        heureDebut: "17:30",
        heureFin: "19:00",
        salle: "Salle A1",
        enseignantId: "ens-1",
        classe: "3ème",
      },
      EXISTANTS,
    );
    expect(contigu.enConflit).toBe(false);

    const autreClasseSansSalle = detecterConflitCreneau(
      {
        coursPlanifieId: "cours-8",
        jourSemaine: 1,
        heureDebut: "15:30",
        heureFin: "17:30",
        salle: null,
        enseignantId: "ens-9",
        classe: "TD",
      },
      EXISTANTS,
    );
    expect(autreClasseSansSalle.enConflit).toBe(false);
  });

  it("ignore le créneau lui-même lors d'une modification", () => {
    const res = detecterConflitCreneau(
      {
        excludeCreneauId: "cr-1",
        coursPlanifieId: "cours-1",
        jourSemaine: 1,
        heureDebut: "15:30",
        heureFin: "17:30",
        salle: "Salle A1",
        enseignantId: "ens-1",
        classe: "3ème",
      },
      EXISTANTS,
    );
    expect(res.enConflit).toBe(false);
  });
});
