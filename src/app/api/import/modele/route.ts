import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { APP_IDENTITY } from "@/lib/constants";

export async function GET() {
  try {
    await exigerPermissionServeur("admin:import:executer");
  } catch {
    return NextResponse.json({ erreur: "Accès refusé" }, { status: 403 });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = `${APP_IDENTITY.nom} — ${APP_IDENTITY.signature}`;

  const fApprenants = wb.addWorksheet("Apprenants");
  fApprenants.columns = [
    { header: "nom", key: "nom", width: 20 },
    { header: "prenom", key: "prenom", width: 20 },
    { header: "sexe", key: "sexe", width: 8 },
    { header: "date_naissance", key: "date_naissance", width: 16 },
    { header: "classe", key: "classe", width: 12 },
    { header: "specialite", key: "specialite", width: 16 },
    { header: "etablissement", key: "etablissement", width: 26 },
    { header: "matricule_scolaire", key: "matricule_scolaire", width: 18 },
    { header: "lieu_residence", key: "lieu_residence", width: 18 },
    { header: "a_son_badge", key: "a_son_badge", width: 14 },
    { header: "malade", key: "malade", width: 10 },
    { header: "details_maladie", key: "details_maladie", width: 28 },
    { header: "tuteur_nom", key: "tuteur_nom", width: 20 },
    { header: "tuteur_prenom", key: "tuteur_prenom", width: 20 },
    { header: "tuteur_telephone", key: "tuteur_telephone", width: 18 },
    { header: "tuteur_residence", key: "tuteur_residence", width: 18 },
  ];
  fApprenants.addRow({
    nom: "MBALLA",
    prenom: "Brice",
    sexe: "M",
    date_naissance: "14/05/2010",
    classe: "3ème",
    specialite: "ALL",
    etablissement: "Lycée de Biyem-Assi",
    matricule_scolaire: "26LBA001",
    lieu_residence: "Kong",
    a_son_badge: "NON",
    malade: "NON",
    details_maladie: "",
    tuteur_nom: "MBALLA",
    tuteur_prenom: "Jean",
    tuteur_telephone: "677000101",
    tuteur_residence: "Kong",
  });

  const fTuteurs = wb.addWorksheet("Tuteurs");
  fTuteurs.columns = [
    { header: "nom", key: "nom", width: 22 },
    { header: "prenom", key: "prenom", width: 22 },
    { header: "telephone", key: "telephone", width: 18 },
    { header: "lieu_residence", key: "lieu_residence", width: 22 },
  ];
  fTuteurs.addRow({
    nom: "OWONA",
    prenom: "Marie",
    telephone: "699000202",
    lieu_residence: "Nkolbisson",
  });

  const fNotes = wb.addWorksheet("Notes");
  fNotes.columns = [
    { header: "apprenant_id", key: "apprenant_id", width: 18 },
    { header: "examen", key: "examen", width: 22 },
    { header: "matiere", key: "matiere", width: 22 },
    { header: "classe", key: "classe", width: 12 },
    { header: "note", key: "note", width: 10 },
  ];
  fNotes.addRow({
    apprenant_id: "REM-2027-0001",
    examen: "Séquence 1",
    matiere: "Mathématiques",
    classe: "3ème",
    note: 14.5,
  });

  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="remedia_modele_import.xlsx"',
    },
  });
}
