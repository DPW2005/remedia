import { notFound } from "next/navigation";
import { ResultatsClasseWorkspace } from "@/components/examens/resultats-classe-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import {
  CLASSES_LISTE,
  extraireClasseEtSpecialite,
  FILTRE_TRONC_COMMUN,
  normaliserSpecialite,
  type ClasseNom,
} from "@/lib/constants";
import { chargerResultatsExamenParClasse } from "@/lib/services/examen-query.service";

export const metadata = {
  title: "Résultats d'examen",
};

export default async function ResultatsExamenPage({
  params,
  searchParams,
}: {
  params: Promise<{ examenId: string }>;
  searchParams: Promise<{ classe?: string; specialite?: string }>;
}) {
  await exigerPermissionServeur("metier:lire");
  const { examenId } = await params;
  const sp = await searchParams;

  const classeRaw: ClasseNom =
    sp.classe && (CLASSES_LISTE as readonly string[]).includes(sp.classe)
      ? (sp.classe as ClasseNom)
      : "3ème";

  const specialiteParam =
    sp.specialite && sp.specialite !== FILTRE_TRONC_COMMUN && sp.specialite !== "TOUTES"
      ? normaliserSpecialite(sp.specialite)
      : undefined;

  const { classe, specialite } = extraireClasseEtSpecialite(classeRaw, specialiteParam);

  const resultats = await chargerResultatsExamenParClasse(examenId, classe, specialite);
  if (!resultats) {
    notFound();
  }

  return <ResultatsClasseWorkspace resultats={resultats} />;
}
