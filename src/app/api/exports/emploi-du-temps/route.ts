import { NextRequest, NextResponse } from "next/server";
import { getAnneeScolaireCourante } from "@/lib/annee-scolaire";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { chargerDonneesEmploiDuTemps } from "@/lib/services/emploi-du-temps-query.service";
import {
  construireGrilleExportEdt,
  construireLignesClasseSpecialiteEdt,
} from "@/lib/services/emploi-du-temps.service";
import { genererClasseurExcel } from "@/lib/services/exports/excel-export.service";
import { genererEmploiDuTempsPdf } from "@/lib/services/exports/pdf-export.service";

export async function GET(req: NextRequest) {
  try {
    await exigerPermissionServeur("metier:exporter");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const annee = await getAnneeScolaireCourante();
  if (!annee) {
    return NextResponse.json({ erreur: "Aucune année scolaire" }, { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf";
  const filtreClasse = sp.get("classe") ?? "TOUTES";
  const filtreSpecialite = sp.get("specialite") ?? "TOUTES";
  const filtreEns = sp.get("enseignantId") ?? "TOUS";
  const filtreDept = sp.get("departementId") ?? "TOUS";

  const { creneaux, couplesSupplementaires } = await chargerDonneesEmploiDuTemps(annee.id);

  const creneauxFiltres = creneaux.filter((c) => {
    if (filtreEns !== "TOUS" && c.enseignantId !== filtreEns) return false;
    if (filtreDept !== "TOUS" && c.departementId !== filtreDept) return false;
    return true;
  });

  const lignes = construireLignesClasseSpecialiteEdt({
    couplesSupplementaires,
    filtreClasse,
    filtreSpecialite,
  });

  const { jours, lignesFormatees } = construireGrilleExportEdt({
    creneaux: creneauxFiltres,
    lignes,
  });

  const titre = `Emploi du temps hebdomadaire (${annee.libelle})`;
  const sousTitre = "Emploi du temps type défini par les créneaux horaires";

  if (format === "xlsx") {
    const colonnes = [
      { header: "Classe", key: "classe", width: 10 },
      { header: "Spécialité", key: "specialite", width: 14 },
      ...jours.map((j) => ({
        header: j.libelle,
        key: `j${j.numero}`,
        width: 28,
      })),
    ];
    const lignesExcel = lignesFormatees.map((row) => {
      const obj: Record<string, string> = {
        classe: row.classe,
        specialite: row.specialite,
      };
      jours.forEach((j, idx) => {
        obj[`j${j.numero}`] = row.cellules[idx] ?? "—";
      });
      return obj;
    });
    const buf = await genererClasseurExcel({
      titre,
      sousTitre,
      nomFeuille: "Emploi du temps",
      colonnes,
      lignes: lignesExcel,
    });
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="remedia_emploi_du_temps_${annee.libelle}.xlsx"`,
      },
    });
  }

  const filtresActifs: string[] = [];
  if (filtreClasse !== "TOUTES") filtresActifs.push(`Classe : ${filtreClasse}`);
  if (filtreSpecialite !== "TOUTES") filtresActifs.push(`Spécialité : ${filtreSpecialite}`);
  if (filtreEns !== "TOUS") filtresActifs.push("Filtré par enseignant");
  if (filtreDept !== "TOUS") filtresActifs.push("Filtré par département");

  const pdf = await genererEmploiDuTempsPdf({
    anneeLibelle: annee.libelle,
    sousTitre,
    filtresResume:
      filtresActifs.length > 0 ? `Filtres appliqués : ${filtresActifs.join(" · ")}` : undefined,
    jours,
    lignes,
    creneaux: creneauxFiltres,
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="remedia_emploi_du_temps_${annee.libelle}.pdf"`,
    },
  });
}
