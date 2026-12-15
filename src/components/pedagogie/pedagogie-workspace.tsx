"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoursTab } from "./cours-tab";
import { DepartementsTab } from "./departements-tab";
import { EnseignantsTab } from "./enseignants-tab";
import { MatieresTab } from "./matieres-tab";
import type {
  CoursPlanifieDto,
  DepartementDto,
  EnseignantDto,
  MatiereDto,
} from "./types";

export function PedagogieWorkspace({
  ongletInitial,
  anneeLibelle,
  anneeScolaireId,
  anneeCloturee,
  estAdmin,
  specialitesApprenants,
  departements,
  enseignants,
  matieres,
  cours,
}: {
  ongletInitial: string;
  anneeLibelle: string;
  anneeScolaireId: string;
  anneeCloturee: boolean;
  estAdmin: boolean;
  specialitesApprenants: Record<string, string[]>;
  departements: DepartementDto[];
  enseignants: EnseignantDto[];
  matieres: MatiereDto[];
  cours: CoursPlanifieDto[];
}) {
  const [onglet, setOnglet] = useState(ongletInitial);
  const lectureSeule = anneeCloturee && !estAdmin;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cours & Référentiel pédagogique</h1>
        <p className="text-sm text-muted-foreground">
          Année scolaire : <span className="font-medium text-foreground">{anneeLibelle}</span>
        </p>
      </div>

      {anneeCloturee && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {estAdmin
              ? `Attention : l'année ${anneeLibelle} est clôturée. Toute modification en tant qu'administrateur impacte des données archivées.`
              : `L'année ${anneeLibelle} est clôturée : les cours, matières et créneaux sont affichés en lecture seule.`}
          </p>
        </div>
      )}

      <Tabs value={onglet} onValueChange={setOnglet}>
        <TabsList>
          <TabsTrigger value="cours">Cours & Créneaux ({cours.length})</TabsTrigger>
          <TabsTrigger value="matieres">Matières ({matieres.length})</TabsTrigger>
          <TabsTrigger value="enseignants">Enseignants ({enseignants.length})</TabsTrigger>
          <TabsTrigger value="departements">Départements ({departements.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="cours">
          <CoursTab
            cours={cours}
            matieres={matieres}
            enseignants={enseignants}
            anneeScolaireId={anneeScolaireId}
            lectureSeule={lectureSeule}
          />
        </TabsContent>

        <TabsContent value="matieres">
          <MatieresTab
            matieres={matieres}
            departements={departements}
            specialitesApprenants={specialitesApprenants}
            anneeScolaireId={anneeScolaireId}
            lectureSeule={lectureSeule}
          />
        </TabsContent>

        <TabsContent value="enseignants">
          <EnseignantsTab enseignants={enseignants} departements={departements} />
        </TabsContent>

        <TabsContent value="departements">
          <DepartementsTab departements={departements} enseignants={enseignants} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
