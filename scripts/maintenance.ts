import { purgerLogsExpires } from "../src/lib/services/maintenance.service";
import { purgerCorbeilleExpiree } from "../src/lib/services/corbeille.service";
import { chargerAnomaliesAnnee } from "../src/lib/services/anomalies-query.service";
import { estModeVercel } from "../src/lib/services/sauvegardes.service";
import { getAnneeScolaireActive } from "../src/lib/annee-scolaire";
import { enregistrerLog } from "../src/lib/audit";

async function main() {
  if (estModeVercel()) {
    console.log(
      "[Maintenance] Tâches planifiées (crond) réservées au serveur local Docker : exécution ignorée sur Vercel.",
    );
    return;
  }

  const logsSupprimes = await purgerLogsExpires();
  const corbeillePurgee = await purgerCorbeilleExpiree();
  const annee = await getAnneeScolaireActive();
  const anomalies = annee ? await chargerAnomaliesAnnee(annee.id) : [];

  const resume = `Maintenance planifiée : ${logsSupprimes} log(s) purgé(s), ${corbeillePurgee} élément(s) corbeille purgé(s), ${anomalies.length} anomalie(s) détectée(s).`;
  console.log(`[Remedia] ${resume}`);

  await enregistrerLog({
    utilisateurId: null,
    message: resume,
    api: "scripts/maintenance.ts",
  });
}

main().catch((err) => {
  console.error("[Maintenance] Erreur :", err);
  process.exit(1);
});
