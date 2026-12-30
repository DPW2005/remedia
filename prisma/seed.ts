import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import {
  Classe,
  EtatSauvegardeLocal,
  EtatSyncDrive,
  PrismaClient,
  Role,
  Sexe,
  StatutAnneeScolaire,
  StatutApprenant,
  StatutPresence,
  StatutSeance,
  TypeSauvegarde,
} from "@prisma/client";
import {
  PARAMETRES_DEFAUT,
  serialiserParametre,
  type ParametresApplication,
} from "../src/lib/parametres";
import {
  extraireAnneeCodeApprenant,
  formaterCodeApprenantParClasse,
  resoudrePrefixeClasseSpecialite,
} from "../src/lib/id-generator";

const prisma = new PrismaClient();

const NOMS_FICTIFS = [
  "Mballa", "Fotsing", "Nkeng", "Tchatchoua", "Owona", "Kouam", "Ndi", "Eyenga",
  "Essomba", "Djomo", "Bikoi", "Mekongo", "Njoya", "Simo", "Wamba", "Kengne",
  "Tamo", "Nana", "Ngono", "Abega", "Zang", "Mvele", "Bella", "Kouakam",
  "Ndam", "Moudio", "Eboa", "Lobe", "Mouelle", "Nlend", "Tchoupo", "Kenfack",
];

const PRENOMS_M = [
  "Brice", "Kevin", "Rodrigue", "Ulrich", "Junior", "Cedric", "Gaël", "Wilfried",
  "Boris", "Franck", "Arnaud", "Christian", "Yannick", "cabrel", "Thierry", "Landry",
];

const PRENOMS_F = [
  "Ornella", "Clarisse", "Sandrine", "Mireille", "Pamela", "Audrey", "Laetitia", "Stéphanie",
  "Nadège", "Solange", "Vanessa", "Carole", "Syntia", "Daniele", "Estelle", "Ghislaine",
];

const ETABLISSEMENTS = [
  "Lycée Général Leclerc",
  "Lycée de Biyem-Assi",
  "Lycée de Ngoa-Ekellé",
  "Collège Vogt",
  "Collège Jean Tabi",
  "Lycée Bilingue d'Essos",
  "Collège de la Retraite",
  "Lycée Technique de Nkolbisson",
];

const QUARTIERS = [
  "Kong", "Nkolbisson", "Biyem-Assi", "Mendong", "Simbock", "Melen",
  "Etoug-Ebe", "Ngoa-Ekellé", "Efoulan", "Obili", "Nsam", "Mimboman",
];

function dateUtc(annee: number, mois1a12: number, jour: number): Date {
  return new Date(Date.UTC(annee, mois1a12 - 1, jour));
}

function capitaliser(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

async function genererModeleExcel() {
  const dossier = path.join(process.cwd(), "prisma", "templates");
  fs.mkdirSync(dossier, { recursive: true });
  const chemin = path.join(dossier, "modele-import-remedia.xlsx");

  const classeur = new ExcelJS.Workbook();
  classeur.creator = "Remedia — CCRN · CRECK";

  const fApprenants = classeur.addWorksheet("Apprenants");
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

  const fTuteurs = classeur.addWorksheet("Tuteurs");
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

  const fNotes = classeur.addWorksheet("Notes");
  fNotes.columns = [
    { header: "apprenant_id", key: "apprenant_id", width: 18 },
    { header: "examen", key: "examen", width: 22 },
    { header: "matiere", key: "matiere", width: 22 },
    { header: "classe", key: "classe", width: 12 },
    { header: "note", key: "note", width: 10 },
  ];
  fNotes.addRow({
    apprenant_id: "3A001",
    examen: "Séquence 1",
    matiere: "Mathématiques",
    classe: "3ème",
    note: 14.5,
  });

  await classeur.xlsx.writeFile(chemin);
}

async function effacerDonneesTest() {
  await prisma.$transaction([
    prisma.note.deleteMany(),
    prisma.evaluation.deleteMany(),
    prisma.examen.deleteMany(),
    prisma.presence.deleteMany(),
    prisma.seance.deleteMany(),
    prisma.creneauHoraire.deleteMany(),
    prisma.coursPlanifie.deleteMany(),
    prisma.historiqueApprenant.deleteMany(),
    prisma.apprenant.deleteMany(),
    prisma.tuteur.deleteMany(),
    prisma.matiere.deleteMany(),
    prisma.departement.updateMany({ data: { responsableId: null } }),
    prisma.enseignant.deleteMany(),
    prisma.departement.deleteMany(),
    prisma.anneeScolaire.deleteMany(),
    prisma.sauvegarde.deleteMany(),
    prisma.log.deleteMany(),
    prisma.tentativeConnexion.deleteMany(),
    prisma.session.deleteMany(),
    prisma.utilisateur.deleteMany(),
    prisma.parametre.deleteMany(),
    prisma.compteurCode.deleteMany(),
  ]);
}

function construireParametresSeed(
  driveConserves?: Map<string, string>,
): Record<keyof ParametresApplication, unknown> {
  const base: Record<keyof ParametresApplication, unknown> = {
    ...PARAMETRES_DEFAUT,
    jours_cours: [...PARAMETRES_DEFAUT.jours_cours],
  };

  if (driveConserves) {
    for (const [cle, val] of driveConserves.entries()) {
      if (cle in base) {
        if (cle === "drive_actif") {
          base[cle] = val === "true";
        } else {
          (base as Record<string, unknown>)[cle] = val;
        }
      }
    }
  }

  // Surcharges optionnelles Google Drive via variables d'environnement (.env)
  const envMap: Array<[keyof ParametresApplication, string | undefined]> = [
    ["drive_client_id", process.env.GOOGLE_DRIVE_CLIENT_ID],
    ["drive_client_secret", process.env.GOOGLE_DRIVE_CLIENT_SECRET],
    ["drive_refresh_token", process.env.GOOGLE_DRIVE_REFRESH_TOKEN],
    ["drive_compte_email", process.env.GOOGLE_DRIVE_COMPTE_EMAIL],
    ["drive_folder_id", process.env.GOOGLE_DRIVE_FOLDER_ID],
    ["drive_folder_name", process.env.GOOGLE_DRIVE_FOLDER_NAME],
    ["drive_redirect_uri", process.env.GOOGLE_DRIVE_REDIRECT_URI],
    ["drive_scope", process.env.GOOGLE_DRIVE_SCOPE],
  ];

  for (const [cle, val] of envMap) {
    if (val && val.trim().length > 0) {
      base[cle] = val.trim();
    }
  }

  if (process.env.GOOGLE_DRIVE_ACTIF === "true" || process.env.GOOGLE_DRIVE_ACTIF === "false") {
    base.drive_actif = process.env.GOOGLE_DRIVE_ACTIF === "true";
  } else if (
    typeof base.drive_refresh_token === "string" &&
    base.drive_refresh_token.trim().length > 0
  ) {
    base.drive_actif = true;
  }

  return base;
}

async function seedAdminProductionSeulement() {
  const nbAdmins = await prisma.utilisateur.count({ where: { role: Role.ADMIN } });
  if (nbAdmins === 0) {
    const identifiant = process.env.SEED_ADMIN_IDENTIFIANT || "admin";
    const motDePasse = process.env.SEED_ADMIN_PASSWORD || "ChangerCeMotDePasse123!";
    const nom = process.env.SEED_ADMIN_NOM || "ADMIN";
    const prenom = process.env.SEED_ADMIN_PRENOM || "CCRN";

    const hash = await bcrypt.hash(motDePasse, 12);

    await prisma.utilisateur.create({
      data: {
        identifiant,
        nom,
        prenom,
        motDePasseHash: hash,
        role: Role.ADMIN,
        actif: true,
        doitChangerMotDePasse: true,
      },
    });
  }

  // Nettoyer l'ancien paramètre supprimé
  await prisma.parametre.deleteMany({ where: { cle: "classes_actives" } });

  const parametresInit = construireParametresSeed();
  for (const [cle, val] of Object.entries(parametresInit)) {
    const ser = serialiserParametre(val);
    await prisma.parametre.upsert({
      where: { cle },
      update: {},
      create: { cle, valeur: ser.valeur, type: ser.type },
    });
  }

  const nbAnnees = await prisma.anneeScolaire.count();
  if (nbAnnees === 0) {
    const now = new Date();
    const y = now.getUTCMonth() >= 8 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    await prisma.anneeScolaire.create({
      data: {
        libelle: `${y}-${y + 1}`,
        dateDebut: dateUtc(y, 9, 1),
        dateFin: dateUtc(y + 1, 6, 30),
        statut: StatutAnneeScolaire.EN_COURS,
      },
    });
  }
}

async function main() {
  await genererModeleExcel();

  if (process.env.SEED_ADMIN_ONLY === "true") {
    await seedAdminProductionSeulement();
    console.log(
      "Seed production minimal terminé (premier administrateur et paramètres par défaut).",
    );
    return;
  }

  const driveConserves = new Map<string, string>();
  if (process.env.SEED_PRESERVE_DRIVE === "true") {
    const lignesDrive = await prisma.parametre.findMany({
      where: { cle: { startsWith: "drive_" } },
    });
    for (const l of lignesDrive) {
      driveConserves.set(l.cle, l.valeur);
    }
  }

  console.log("Réinitialisation complète des données de test Remedia...");
  await effacerDonneesTest();

  // 1. Paramètres généraux (y compris session inactive et Google Drive)
  const parametresSeed = construireParametresSeed(
    driveConserves.size > 0 ? driveConserves : undefined,
  );
  for (const [cle, val] of Object.entries(parametresSeed)) {
    const ser = serialiserParametre(val);
    await prisma.parametre.create({
      data: { cle, valeur: ser.valeur, type: ser.type },
    });
  }

  // 2. Utilisateurs (un compte par rôle + 1 compte devant changer son mot de passe)
  const mdpAdmin = process.env.SEED_ADMIN_PASSWORD || "Admin@2026!";
  const adminIdentifiant = process.env.SEED_ADMIN_IDENTIFIANT || "admin";
  const [hashAdmin, hashDelegue, hashUser, hashNouveau] = await Promise.all([
    bcrypt.hash(mdpAdmin, 10),
    bcrypt.hash("Delegue@2026!", 10),
    bcrypt.hash("User@2026!", 10),
    bcrypt.hash("Bienvenue@2026!", 10),
  ]);

  const admin = await prisma.utilisateur.create({
    data: {
      identifiant: adminIdentifiant,
      nom: process.env.SEED_ADMIN_NOM || "NDONG",
      prenom: process.env.SEED_ADMIN_PRENOM || "Paul",
      motDePasseHash: hashAdmin,
      role: Role.ADMIN,
      actif: true,
      doitChangerMotDePasse: false,
    },
  });

  const delegue = await prisma.utilisateur.create({
    data: {
      identifiant: "delegue",
      nom: "ATEBA",
      prenom: "Clarisse",
      motDePasseHash: hashDelegue,
      role: Role.DELEGUE,
      actif: true,
      doitChangerMotDePasse: false,
    },
  });

  const utilisateur = await prisma.utilisateur.create({
    data: {
      identifiant: "utilisateur",
      nom: "MBARGA",
      prenom: "Samuel",
      motDePasseHash: hashUser,
      role: Role.UTILISATEUR,
      actif: true,
      doitChangerMotDePasse: false,
    },
  });

  await prisma.utilisateur.create({
    data: {
      identifiant: "nouveau",
      nom: "FOKOU",
      prenom: "Aline",
      motDePasseHash: hashNouveau,
      role: Role.UTILISATEUR,
      actif: true,
      doitChangerMotDePasse: true,
    },
  });

  // 3. Années scolaires (une clôturée, une en cours)
  const anneeCloturee = await prisma.anneeScolaire.create({
    data: {
      libelle: "2025-2026",
      dateDebut: dateUtc(2025, 9, 8),
      dateFin: dateUtc(2026, 6, 30),
      statut: StatutAnneeScolaire.CLOTUREE,
    },
  });

  const anneeEnCours = await prisma.anneeScolaire.create({
    data: {
      libelle: "2026-2027",
      dateDebut: dateUtc(2026, 9, 7),
      dateFin: dateUtc(2027, 6, 30),
      statut: StatutAnneeScolaire.EN_COURS,
    },
  });

  // 4. Départements & Enseignants
  const deptMaths = await prisma.departement.create({ data: { nom: "Mathématiques" } });
  const deptPhys = await prisma.departement.create({ data: { nom: "Physique-Chimie" } });
  const deptSvt = await prisma.departement.create({ data: { nom: "SVT" } });
  const deptLettres = await prisma.departement.create({ data: { nom: "Français & Philosophie" } });
  const deptLangues = await prisma.departement.create({ data: { nom: "Langues" } });

  const ensMaths1 = await prisma.enseignant.create({
    data: { nom: "TCHOUNKEU", prenom: "Marcel", telephone: "677112201", departementId: deptMaths.id },
  });
  const ensMaths2 = await prisma.enseignant.create({
    data: { nom: "NGUEMA", prenom: "Éric", telephone: "677112202", departementId: deptMaths.id },
  });
  const ensPhys1 = await prisma.enseignant.create({
    data: { nom: "KAMGA", prenom: "Valérie", telephone: "677112203", departementId: deptPhys.id },
  });
  const ensPhys2 = await prisma.enseignant.create({
    data: { nom: "BIYONG", prenom: "Hervé", telephone: "677112204", departementId: deptPhys.id },
  });
  const ensSvt1 = await prisma.enseignant.create({
    data: { nom: "ESSOMBA", prenom: "Béatrice", telephone: "677112205", departementId: deptSvt.id },
  });
  const ensLettres1 = await prisma.enseignant.create({
    data: { nom: "ONDOA", prenom: "Jean-Claude", telephone: "677112206", departementId: deptLettres.id },
  });
  const ensLangues1 = await prisma.enseignant.create({
    data: { nom: "NGA", prenom: "Brigitte", telephone: "677112207", departementId: deptLangues.id },
  });
  // Enseignant volontairement sans créneau (anomalie seed)
  await prisma.enseignant.create({
    data: { nom: "MVELE", prenom: "Gaston", telephone: "677112208", departementId: deptLangues.id },
  });

  await Promise.all([
    prisma.departement.update({ where: { id: deptMaths.id }, data: { responsableId: ensMaths1.id } }),
    prisma.departement.update({ where: { id: deptPhys.id }, data: { responsableId: ensPhys1.id } }),
    prisma.departement.update({ where: { id: deptSvt.id }, data: { responsableId: ensSvt1.id } }),
    prisma.departement.update({ where: { id: deptLettres.id }, data: { responsableId: ensLettres1.id } }),
    prisma.departement.update({ where: { id: deptLangues.id }, data: { responsableId: ensLangues1.id } }),
  ]);

  // 5. Matières, Cours planifiés & Créneaux (heures variables selon les jours, sans chevauchement)
  async function creerCoursAvecCreneaux(params: {
    nom: string;
    deptId: string;
    classe: Classe;
    specialite?: string | null;
    coef: number;
    ensId: string;
    creneaux: Array<{ jour: number; debut: string; fin: string; salle?: string }>;
  }) {
    const matiere = await prisma.matiere.create({
      data: {
        nom: params.nom,
        departementId: params.deptId,
        classe: params.classe,
        specialite: params.specialite ?? null,
        coefficient: params.coef,
        anneeScolaireId: anneeEnCours.id,
      },
    });
    const cours = await prisma.coursPlanifie.create({
      data: {
        matiereId: matiere.id,
        enseignantId: params.ensId,
        anneeScolaireId: anneeEnCours.id,
      },
    });
    const creneauxCrees = [];
    for (const c of params.creneaux) {
      const cr = await prisma.creneauHoraire.create({
        data: {
          coursPlanifieId: cours.id,
          jourSemaine: c.jour,
          heureDebut: c.debut,
          heureFin: c.fin,
          salle: c.salle ?? null,
        },
      });
      creneauxCrees.push(cr);
    }
    return { matiere, cours, creneaux: creneauxCrees };
  }

  const c3eMaths = await creerCoursAvecCreneaux({
    nom: "Mathématiques",
    deptId: deptMaths.id,
    classe: Classe.TROISIEME,
    coef: 4,
    ensId: ensMaths1.id,
    creneaux: [
      { jour: 1, debut: "16:00", fin: "18:00", salle: "Salle A1" },
      { jour: 6, debut: "08:00", fin: "10:00", salle: "Salle A1" },
    ],
  });

  const c3eFr = await creerCoursAvecCreneaux({
    nom: "Français",
    deptId: deptLettres.id,
    classe: Classe.TROISIEME,
    coef: 3,
    ensId: ensLettres1.id,
    creneaux: [
      { jour: 3, debut: "14:00", fin: "16:00", salle: "Salle A1" },
      { jour: 6, debut: "10:15", fin: "12:15", salle: "Salle A1" },
    ],
  });

  const c3eAll = await creerCoursAvecCreneaux({
    nom: "Allemand",
    deptId: deptLangues.id,
    classe: Classe.TROISIEME,
    specialite: "ALL",
    coef: 2,
    ensId: ensLangues1.id,
    creneaux: [{ jour: 5, debut: "16:00", fin: "18:00", salle: "Salle B2" }],
  });

  const cPsPhys = await creerCoursAvecCreneaux({
    nom: "Physique-Chimie",
    deptId: deptPhys.id,
    classe: Classe.PS,
    coef: 4,
    ensId: ensPhys1.id,
    creneaux: [
      { jour: 2, debut: "16:00", fin: "18:00", salle: "Salle B1" },
      { jour: 6, debut: "08:00", fin: "10:00", salle: "Salle B1" },
    ],
  });

  const cPcMaths = await creerCoursAvecCreneaux({
    nom: "Mathématiques",
    deptId: deptMaths.id,
    classe: Classe.PS,
    specialite: "C",
    coef: 5,
    ensId: ensMaths2.id,
    creneaux: [
      { jour: 4, debut: "16:00", fin: "18:00", salle: "Salle B1" },
      { jour: 6, debut: "10:15", fin: "12:15", salle: "Salle B1" },
    ],
  });

  const cTsMaths = await creerCoursAvecCreneaux({
    nom: "Mathématiques",
    deptId: deptMaths.id,
    classe: Classe.TS,
    coef: 6,
    ensId: ensMaths1.id,
    creneaux: [
      { jour: 2, debut: "16:00", fin: "18:00", salle: "Salle C1" },
      { jour: 4, debut: "16:00", fin: "18:00", salle: "Salle C1" },
    ],
  });

  const cTdSvt = await creerCoursAvecCreneaux({
    nom: "SVT",
    deptId: deptSvt.id,
    classe: Classe.TS,
    specialite: "D",
    coef: 4,
    ensId: ensSvt1.id,
    creneaux: [
      { jour: 1, debut: "16:00", fin: "18:00", salle: "Salle C2" },
      { jour: 6, debut: "08:00", fin: "10:00", salle: "Salle C2" },
    ],
  });

  const cTcPhys = await creerCoursAvecCreneaux({
    nom: "Physique",
    deptId: deptPhys.id,
    classe: Classe.TS,
    specialite: "C",
    coef: 5,
    ensId: ensPhys2.id,
    creneaux: [{ jour: 3, debut: "15:30", fin: "17:30", salle: "Salle C1" }],
  });

  const cPa4Fr = await creerCoursAvecCreneaux({
    nom: "Littérature",
    deptId: deptLettres.id,
    classe: Classe.PA4,
    coef: 4,
    ensId: ensLettres1.id,
    creneaux: [{ jour: 5, debut: "16:00", fin: "18:00", salle: "Salle D1" }],
  });

  // Cours volontairement sans créneau (anomalie seed)
  await creerCoursAvecCreneaux({
    nom: "Philosophie",
    deptId: deptLettres.id,
    classe: Classe.TA4,
    coef: 4,
    ensId: ensLettres1.id,
    creneaux: [],
  });

  // Note : TA4ESP n'a volontairement aucun cours (ni en TA4ESP ni créneau en TA4) pour tester l'anomalie "apprenant actif dans une classe sans cours"
  // (Remarque: Philosophie TA4 existe sans créneau, on garde PA4ESP couvert par PA4, et pour une classe complètement sans cours on laisse PD sans cours ou TA4ALL si TA4 n'avait pas Philosophie — ajoutons un apprenant en PD et enlevons aucun cours PD, wait: PD hérite de PS qui a cPsPhys! Utilisons TA4ESP sans cours si TA4 n'a pas de cours, ou créons simplement une matière en 2025-2026 pour l'année clôturée.)
  await prisma.matiere.create({
    data: {
      nom: "Mathématiques",
      departementId: deptMaths.id,
      classe: Classe.TROISIEME,
      coefficient: 4,
      anneeScolaireId: anneeCloturee.id,
    },
  });

  // 6. Tuteurs (45 tuteurs fictifs)
  const tuteurs = [];
  for (let i = 0; i < 45; i++) {
    const nom = NOMS_FICTIFS[i % NOMS_FICTIFS.length]!.toUpperCase();
    const prenom = capitaliser(i % 2 === 0 ? PRENOMS_M[i % PRENOMS_M.length]! : PRENOMS_F[i % PRENOMS_F.length]!);
    const tuteur = await prisma.tuteur.create({
      data: {
        nom,
        prenom,
        lieuResidence: QUARTIERS[i % QUARTIERS.length]!,
        telephone: `677${String(200000 + i * 137).slice(0, 6)}`,
      },
    });
    tuteurs.push(tuteur);
  }
  // Tuteur supprimé dans la corbeille
  await prisma.tuteur.create({
    data: {
      nom: "TUTEUR_ARCHIVE",
      prenom: "Jean",
      lieuResidence: "Kong",
      telephone: "699998877",
      deletedAt: new Date(),
      deletedBy: admin.id,
      lotSuppressionId: "lot-seed-tuteur-1",
    },
  });

  // 7. Apprenants (~102 répartis sur les 5 classes socles et leurs spécialités)
  const classesRepartition: Array<{ classe: Classe; specialite: string }> = [
    { classe: Classe.TROISIEME, specialite: "ALL" },
    { classe: Classe.TROISIEME, specialite: "ESP" },
    { classe: Classe.TROISIEME, specialite: "Chinoise" },
    { classe: Classe.TROISIEME, specialite: "Italienne" },
    { classe: Classe.PS, specialite: "C" },
    { classe: Classe.PS, specialite: "D" },
    { classe: Classe.PS, specialite: "Technique" },
    { classe: Classe.PA4, specialite: "ESP" },
    { classe: Classe.PA4, specialite: "ALL" },
    { classe: Classe.PA4, specialite: "SES" },
    { classe: Classe.TS, specialite: "C" },
    { classe: Classe.TS, specialite: "D" },
    { classe: Classe.TS, specialite: "Technique" },
    { classe: Classe.TA4, specialite: "ESP" },
    { classe: Classe.TA4, specialite: "ALL" },
    { classe: Classe.TA4, specialite: "Chinoise" },
    { classe: Classe.TA4, specialite: "Italienne" },
    { classe: Classe.TA4, specialite: "SES" },
  ];

  const apprenantsCrees = [];
  const totalApprenants = 102;
  const anneeCodeSeed = extraireAnneeCodeApprenant(anneeEnCours);
  const existantsParClasseSeed = new Map<Classe, Array<{ id: string; specialite: string | null }>>();
  const compteursParPrefixeSeed = new Map<string, number>();

  const attribuerIdSeed = (classe: Classe, specialite: string | null): string => {
    const existants = existantsParClasseSeed.get(classe) ?? [];
    const prefixe = resoudrePrefixeClasseSpecialite(classe, specialite, existants);
    const rang = (compteursParPrefixeSeed.get(prefixe) ?? 0) + 1;
    compteursParPrefixeSeed.set(prefixe, rang);
    const id = formaterCodeApprenantParClasse(prefixe, rang);
    existants.push({ id, specialite });
    existantsParClasseSeed.set(classe, existants);
    return id;
  };

  for (let i = 1; i <= totalApprenants; i++) {
    const sexe = i % 2 === 0 ? Sexe.F : Sexe.M;
    const nom = NOMS_FICTIFS[(i * 3) % NOMS_FICTIFS.length]!.toUpperCase();
    const prenom = capitaliser(
      sexe === Sexe.M
        ? PRENOMS_M[i % PRENOMS_M.length]!
        : PRENOMS_F[i % PRENOMS_F.length]!,
    );
    const { classe, specialite } = classesRepartition[i % classesRepartition.length]!;
    const moisInscription = 9 + (i % 4); // Septembre (9) à Décembre (12) 2026
    const jourInscription = 1 + (i % 24);
    const dateEnreg = dateUtc(2026, moisInscription, jourInscription);
    const statut =
      i % 25 === 0
        ? StatutApprenant.SUSPENDU
        : i % 40 === 0
          ? StatutApprenant.EXCLU
          : StatutApprenant.ACTIF;

    const malade = i % 18 === 0;
    // Anomalie volontaire sur i === 36 : malade = true sans détails
    const detailsMaladie = malade ? (i === 36 ? null : "Asthme léger — inhalateur en sac") : null;
    // Anomalie volontaire sur i === 15 : apprenant sans tuteur
    const tuteurId = i === 15 ? null : tuteurs[i % tuteurs.length]!.id;
    const id = attribuerIdSeed(classe, specialite);
    const dateNaiss = dateUtc(2007 + (i % 4), 1 + (i % 12), 1 + (i % 27));
    const aBadge = i % 3 === 0 && statut === StatutApprenant.ACTIF;

    const app = await prisma.apprenant.create({
      data: {
        id,
        nom,
        prenom,
        sexe,
        etablissement: ETABLISSEMENTS[i % ETABLISSEMENTS.length]!,
        dateNaissance: dateNaiss,
        classe,
        specialite,
        matriculeScolaire:
          i % 10 === 0
            ? null
            : `${String(anneeCodeSeed).slice(-2)}REM${String(i).padStart(4, "0")}`,
        malade,
        detailsMaladie,
        lieuResidence: QUARTIERS[i % QUARTIERS.length]!,
        tuteurId,
        statut,
        aBadge,
        dateEnregistrement: dateEnreg,
        anneeScolaireId: anneeEnCours.id,
      },
    });

    await prisma.historiqueApprenant.create({
      data: {
        apprenantId: app.id,
        anneeScolaireId: anneeEnCours.id,
        classe,
        specialite,
        statut: StatutApprenant.ACTIF,
        dateEffet: dateEnreg,
        motif: "Inscription initiale",
        createdBy: admin.id,
      },
    });

    if (statut !== StatutApprenant.ACTIF) {
      await prisma.historiqueApprenant.create({
        data: {
          apprenantId: app.id,
          anneeScolaireId: anneeEnCours.id,
          classe,
          specialite,
          statut,
          dateEffet: dateUtc(2026, 11, 20),
          motif: statut === StatutApprenant.SUSPENDU ? "Absence prolongée" : "Décision disciplinaire",
          createdBy: admin.id,
        },
      });
    }

    apprenantsCrees.push(app);
  }

  // Doublon volontaire (même nom, prénom et date de naissance que le premier apprenant)
  const premier = apprenantsCrees[0]!;
  const doublon = await prisma.apprenant.create({
    data: {
      id: attribuerIdSeed(premier.classe, premier.specialite),
      nom: premier.nom,
      prenom: premier.prenom,
      sexe: premier.sexe,
      etablissement: premier.etablissement,
      dateNaissance: premier.dateNaissance,
      classe: premier.classe,
      specialite: premier.specialite,
      matriculeScolaire: null,
      malade: false,
      lieuResidence: premier.lieuResidence,
      tuteurId: tuteurs[1]!.id,
      statut: StatutApprenant.ACTIF,
      dateEnregistrement: dateUtc(2026, 11, 5),
      anneeScolaireId: anneeEnCours.id,
    },
  });

  await prisma.historiqueApprenant.create({
    data: {
      apprenantId: doublon.id,
      anneeScolaireId: anneeEnCours.id,
      classe: doublon.classe,
      specialite: doublon.specialite,
      statut: StatutApprenant.ACTIF,
      dateEffet: doublon.dateEnregistrement,
      motif: "Inscription initiale",
      createdBy: admin.id,
    },
  });
  apprenantsCrees.push(doublon);

  // Apprenant dans la corbeille
  await prisma.apprenant.create({
    data: {
      id: attribuerIdSeed(Classe.TROISIEME, "ALL"),
      nom: "KENGNE_SUPPRIME",
      prenom: "Fabrice",
      sexe: Sexe.M,
      etablissement: "Collège Vogt",
      dateNaissance: dateUtc(2009, 4, 12),
      classe: Classe.TROISIEME,
      specialite: "ALL",
      lieuResidence: "Kong",
      tuteurId: tuteurs[2]!.id,
      statut: StatutApprenant.ACTIF,
      anneeScolaireId: anneeEnCours.id,
      deletedAt: new Date(),
      deletedBy: admin.id,
      lotSuppressionId: "lot-seed-app-1",
    },
  });

  await prisma.compteurCode.createMany({
    data: Array.from(compteursParPrefixeSeed.entries()).map(([prefixe, valeur]) => ({
      cle: `apprenant_classe_${prefixe}`,
      valeur,
    })),
  });

  // 8. Séances sur plusieurs semaines + Présences variées + 1 séance passée sans appel (anomalie)
  const datesSamedis = [
    dateUtc(2026, 11, 7),
    dateUtc(2026, 11, 14),
    dateUtc(2026, 11, 21),
    dateUtc(2026, 11, 28),
    dateUtc(2026, 12, 5),
  ];

  const apprenants3e = apprenantsCrees.filter(
    (a) => a.statut === StatutApprenant.ACTIF && a.classe === Classe.TROISIEME,
  );

  for (let idx = 0; idx < datesSamedis.length; idx++) {
    const d = datesSamedis[idx]!;
    const estDerniere = idx === datesSamedis.length - 1;

    const seance3e = await prisma.seance.create({
      data: {
        coursPlanifieId: c3eMaths.cours.id,
        creneauSourceId: c3eMaths.creneaux[1]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: d,
        heureDebut: "08:00",
        heureFin: "10:00",
        salle: "Salle A1",
        statut: StatutSeance.TENUE,
      },
    });

    // On omet volontairement l'appel sur la dernière séance passée pour déclencher l'anomalie
    if (!estDerniere) {
      for (let j = 0; j < apprenants3e.length; j++) {
        const app = apprenants3e[j]!;
        const statutPres =
          j % 7 === 0
            ? StatutPresence.ABSENT
            : j % 11 === 0
              ? StatutPresence.ABSENT_JUSTIFIE
              : StatutPresence.PRESENT;
        await prisma.presence.create({
          data: {
            seanceId: seance3e.id,
            apprenantId: app.id,
            statut: statutPres,
            motif: statutPres === StatutPresence.ABSENT_JUSTIFIE ? "Rendez-vous médical" : null,
          },
        });
      }
    }

    await prisma.seance.create({
      data: {
        coursPlanifieId: cPsPhys.cours.id,
        creneauSourceId: cPsPhys.creneaux[1]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: d,
        heureDebut: "08:00",
        heureFin: "10:00",
        salle: "Salle B1",
        statut: idx === 2 ? StatutSeance.ANNULEE : StatutSeance.TENUE,
        motifAnnulation: idx === 2 ? "Réunion pédagogique CRECK" : null,
      },
    });
  }

  // Quelques séances planifiées à venir (semaine du 11 décembre 2026)
  await prisma.seance.createMany({
    data: [
      {
        coursPlanifieId: c3eMaths.cours.id,
        creneauSourceId: c3eMaths.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 14),
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle A1",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: c3eFr.cours.id,
        creneauSourceId: c3eFr.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 16),
        heureDebut: "14:00",
        heureFin: "16:00",
        salle: "Salle A1",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: c3eAll.cours.id,
        creneauSourceId: c3eAll.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 11),
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle B2",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: cTsMaths.cours.id,
        creneauSourceId: cTsMaths.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 15),
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle C1",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: cPcMaths.cours.id,
        creneauSourceId: cPcMaths.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 17),
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle B1",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: cTdSvt.cours.id,
        creneauSourceId: cTdSvt.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 14),
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle C2",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: cTcPhys.cours.id,
        creneauSourceId: cTcPhys.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 16),
        heureDebut: "15:30",
        heureFin: "17:30",
        salle: "Salle C1",
        statut: StatutSeance.PLANIFIEE,
      },
      {
        coursPlanifieId: cPa4Fr.cours.id,
        creneauSourceId: cPa4Fr.creneaux[0]!.id,
        anneeScolaireId: anneeEnCours.id,
        date: dateUtc(2026, 12, 11),
        heureDebut: "16:00",
        heureFin: "18:00",
        salle: "Salle D1",
        statut: StatutSeance.PLANIFIEE,
      },
    ],
  });

  // 9. Deux examens avec évaluations (remplie, incomplètes, vide) et notes
  const exam1 = await prisma.examen.create({
    data: {
      nom: "Séquence 1",
      dateDebut: dateUtc(2026, 10, 26),
      dateFin: dateUtc(2026, 10, 31),
      anneeScolaireId: anneeEnCours.id,
    },
  });

  const exam2 = await prisma.examen.create({
    data: {
      nom: "Examen Blanc 1",
      dateDebut: dateUtc(2026, 11, 30),
      dateFin: dateUtc(2026, 12, 5),
      anneeScolaireId: anneeEnCours.id,
    },
  });

  const eval3eMaths1 = await prisma.evaluation.create({
    data: { examenId: exam1.id, coursPlanifieId: c3eMaths.cours.id },
  });
  const eval3eFr1 = await prisma.evaluation.create({
    data: { examenId: exam1.id, coursPlanifieId: c3eFr.cours.id },
  });
  const eval3eAll1 = await prisma.evaluation.create({
    data: { examenId: exam1.id, coursPlanifieId: c3eAll.cours.id },
  });
  const evalPcMaths1 = await prisma.evaluation.create({
    data: { examenId: exam1.id, coursPlanifieId: cPcMaths.cours.id },
  });
  const eval3eMaths2 = await prisma.evaluation.create({
    data: { examenId: exam2.id, coursPlanifieId: c3eMaths.cours.id },
  });
  // Évaluation volontairement vide (0 note saisie) pour tester le filtre « Vide »
  await prisma.evaluation.create({
    data: { examenId: exam2.id, coursPlanifieId: cPsPhys.cours.id },
  });

  for (let i = 0; i < apprenants3e.length; i++) {
    const app = apprenants3e[i]!;
    const noteM = 6 + ((i * 3) % 14); // entre 6 et 19
    const noteF = 8 + ((i * 5) % 11); // entre 8 et 18
    await prisma.note.create({
      data: { evaluationId: eval3eMaths1.id, apprenantId: app.id, valeur: noteM },
    });
    // On laisse volontairement la note de Français manquante pour le dernier apprenant
    if (i < apprenants3e.length - 1) {
      await prisma.note.create({
        data: { evaluationId: eval3eFr1.id, apprenantId: app.id, valeur: noteF },
      });
    }
    if (i < Math.floor(apprenants3e.length / 2)) {
      await prisma.note.create({
        data: { evaluationId: eval3eMaths2.id, apprenantId: app.id, valeur: Math.min(20, noteM + 1) },
      });
    }
  }

  // Notes complètes pour Allemand (3ème ALL) -> statut REMPLIE
  const apprenants3eAll = apprenants3e.filter((a) => a.specialite === "ALL");
  for (let i = 0; i < apprenants3eAll.length; i++) {
    const app = apprenants3eAll[i]!;
    await prisma.note.create({
      data: {
        evaluationId: eval3eAll1.id,
        apprenantId: app.id,
        valeur: 10 + ((i * 2) % 9),
      },
    });
  }

  // Notes partielles pour Mathématiques (PS C) -> statut INCOMPLETE
  const apprenantsPsC = apprenantsCrees.filter(
    (a) =>
      a.statut === StatutApprenant.ACTIF &&
      a.classe === Classe.PS &&
      a.specialite === "C",
  );
  for (let i = 0; i < Math.max(0, apprenantsPsC.length - 1); i++) {
    const app = apprenantsPsC[i]!;
    await prisma.note.create({
      data: {
        evaluationId: evalPcMaths1.id,
        apprenantId: app.id,
        valeur: 9 + ((i * 3) % 10),
      },
    });
  }

  // 10. Logs et sauvegardes fictives (cohérentes avec la synchro Google Drive)
  await prisma.log.createMany({
    data: [
      {
        utilisateurId: admin.id,
        message: "Initialisation de la base de démonstration Remedia",
        api: "prisma/seed.ts",
      },
      {
        utilisateurId: delegue.id,
        message: "Consultation des statistiques de présence",
        api: "GET /",
      },
      {
        utilisateurId: utilisateur.id,
        message: "Saisie de l'appel pour la séance de Mathématiques (3ème)",
        api: "enregistrerAppelAction",
      },
    ],
  });

  const driveDejaConfigure = Boolean(parametresSeed.drive_actif && parametresSeed.drive_refresh_token);
  await prisma.sauvegarde.create({
    data: {
      nomFichier: "remedia_2026-12-08_2200.dump",
      tailleOctets: BigInt(425984),
      type: TypeSauvegarde.AUTOMATIQUE,
      etatLocal: EtatSauvegardeLocal.OK,
      etatDrive: EtatSyncDrive.EN_ATTENTE,
      message: driveDejaConfigure
        ? "Sauvegarde locale prête — en attente de synchronisation vers Google Drive."
        : "Synchronisation Drive en attente : configurez et liez Google Drive dans Paramètres / Sauvegardes.",
    },
  });

  console.log(
    `Seed terminé : ${totalApprenants + 1} apprenants (actifs/statuts), 1 en corbeille, 45 tuteurs, 8 enseignants, 2 années scolaires, 2 examens, paramètres (dont session inactive & Google Drive) et modèle Excel généré.`,
  );
}

main()
  .catch((err) => {
    console.error("Erreur lors du seed Remedia :", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
