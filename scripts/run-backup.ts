import { TypeSauvegarde } from "@prisma/client";
import { executerSauvegardeLocale } from "../src/lib/services/sauvegardes.service";

async function main() {
  const res = await executerSauvegardeLocale(TypeSauvegarde.AUTOMATIQUE);
  console.log(
    `[Sauvegarde] ${res.nomFichier} (${res.etatLocal}, Drive: ${res.etatDrive})`,
  );
}

main().catch((err) => {
  console.error("[Sauvegarde] Erreur :", err);
  process.exit(1);
});
