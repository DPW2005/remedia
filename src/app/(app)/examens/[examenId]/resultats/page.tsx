import { notFound } from "next/navigation";
import { ResultatsClasseWorkspace } from "@/components/examens/resultats-classe-workspace";
import { exigerPermissionServeur } from "@/lib/auth-server";
import { CLASSES_LISTE, type ClasseNom } from "@/lib/constants";
import { chargerResultatsExamenParClasse } from "@/lib/services/examen-query.service";

export const metadata = {
  title: "Résultats d'examen",
};

export default async function ResultatsExamenPage({
  params,
  searchParams,
}: {
  params: Promise<{ examenId: string }>;
  searchParams: Promise<{ classe?: string }>;
}) {
  await exigerPermissionServeur("metier:lire");
  const { examenId } = await params;
  const sp = await searchParams;

  const classeChoisie: ClasseNom =
    sp.classe && (CLASSES_LISTE as readonly string[]).includes(sp.classe)
      ? (sp.classe as ClasseNom)
      : "3ème";

  const resultats = await chargerResultatsExamenParClasse(examenId, classeChoisie);
  if (!resultats) {
    notFound();
  }

  return <ResultatsClasseWorkspace resultats={resultats} />;
}
