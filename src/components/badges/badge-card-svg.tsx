import type { BadgeApprenantItem } from "@/lib/badges/tri";
import {
  BADGE_TEMPLATE,
  choisirCouleurTexteContraste,
  type ModeleBadgeConfig,
} from "@/lib/badges/template";
import {
  ajusterTexteLong,
  estimerLargeurTexte,
  formaterPrenomsBadge,
  mettreEnPageReglementVerso,
} from "@/lib/badges/texte";

function BordureEtFiligraneSvg({ logoDataUrl }: { logoDataUrl: string | null }) {
  const { couleurs, viewBox } = BADGE_TEMPLATE;
  return (
    <>
      <rect x={0} y={0} width={viewBox.largeur} height={viewBox.hauteur} fill={couleurs.fond} />
      {logoDataUrl && (
        <g opacity={couleurs.filigraneOpacite}>
          <image
            href={logoDataUrl}
            x={150}
            y={420}
            width={580}
            height={580}
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      )}
      {/* Barres verticales gauche/droite et filet horizontal en bas */}
      <rect x={26} y={24} width={9} height={1198} fill={couleurs.vert} />
      <rect x={845} y={24} width={9} height={1198} fill={couleurs.vert} />
      <rect x={16} y={1184} width={848} height={9} fill={couleurs.vert} />
    </>
  );
}

/**
 * Composant SVG unique pour le RECTO d'un badge d'accès (partagé entre aperçu écran et PDF vectoriel).
 */
export function BadgeRectoSvg({
  apprenant,
  config,
  logoDataUrl,
  numeroOrdreApercu,
  largeurCss,
  hauteurCss,
}: {
  apprenant: BadgeApprenantItem;
  config: ModeleBadgeConfig;
  logoDataUrl: string | null;
  numeroOrdreApercu?: number;
  largeurCss?: string;
  hauteurCss?: string;
}) {
  const { couleurs, couleursNiveauxDefaut, polices, tailles, textes, viewBox } = BADGE_TEMPLATE;
  const font = polices.principale;
  const couleurPastilleClasse =
    config.couleursNiveaux?.[apprenant.niveau] ?? couleursNiveauxDefaut[apprenant.niveau];
  const couleurTexteClasse = choisirCouleurTexteContraste(couleurPastilleClasse);

  // Données formatées du badge
  const nomAffiche = apprenant.nom.trim().toUpperCase();
  const prenomAffiche = formaterPrenomsBadge(apprenant.prenom);
  const classeAffiche = apprenant.classeAffichage;

  const blocNom = ajusterTexteLong(nomAffiche, {
    largeurMax: 406,
    tailleMax: tailles.valeurChampMax,
    tailleMaxMultiLignes: tailles.valeurChampMultiMax,
    tailleMin: tailles.valeurChampMin,
    maxLignes: 2,
    gras: true,
  });
  const blocPrenom = ajusterTexteLong(prenomAffiche, {
    largeurMax: 406,
    tailleMax: tailles.valeurChampMax,
    tailleMaxMultiLignes: tailles.valeurChampMultiMax,
    tailleMin: tailles.valeurChampMin,
    maxLignes: 2,
    gras: true,
  });
  const blocClasse = ajusterTexteLong(classeAffiche, {
    largeurMax: 406,
    tailleMax: tailles.valeurChampMax,
    tailleMaxMultiLignes: tailles.valeurChampMultiMax,
    tailleMin: tailles.valeurChampMin,
    maxLignes: 2,
    gras: true,
  });

  // Ligne organisation en-tête centrée : "Cercle de " + [réflexion] + " des étudiants Catholiques de KONG"
  const fEntete = tailles.enteteCreck;
  const wPref = estimerLargeurTexte(textes.organisationLignePrefixe, fEntete, false);
  const wMot = estimerLargeurTexte(textes.organisationMotSurligne, fEntete, false) + 18;
  const wSuff = estimerLargeurTexte(textes.organisationLigneSuffixe, fEntete, false);
  const wTotEntete = wPref + wMot + wSuff;
  const xEnteteDebut = Math.max(54, (viewBox.largeur - wTotEntete) / 2);
  const xMotBox = xEnteteDebut + wPref + 2;
  const xSuffDebut = xMotBox + wMot + 4;

  // Pastilles pleine largeur : MATRICULE, CONTACT PARENT, ÉTABLISSEMENT
  const texteMatricule = apprenant.matriculeScolaire?.trim()
    ? `${apprenant.id} / ${apprenant.matriculeScolaire.trim()}`
    : `${apprenant.id} /`;
  const blocMat = ajusterTexteLong(texteMatricule, {
    largeurMax: 548,
    tailleMax: tailles.valeurPastilleMax,
    tailleMaxMultiLignes: tailles.valeurPastilleMultiMax,
    tailleMin: tailles.valeurPastilleMin,
    maxLignes: 2,
    gras: true,
  });

  const contactParent = apprenant.tuteurTelephone?.trim() || "";
  const blocContact = ajusterTexteLong(contactParent, {
    largeurMax: 472,
    tailleMax: tailles.valeurPastilleMax,
    tailleMaxMultiLignes: tailles.valeurPastilleMultiMax,
    tailleMin: tailles.valeurPastilleMin,
    maxLignes: 2,
    gras: true,
  });

  const etablissement = apprenant.etablissement?.trim() || "";
  const blocEtab = ajusterTexteLong(etablissement, {
    largeurMax: 488,
    tailleMax: tailles.valeurPastilleMax,
    tailleMaxMultiLignes: tailles.valeurPastilleMultiMax,
    tailleMin: tailles.valeurPastilleMin,
    maxLignes: 2,
    gras: true,
  });

  const texteMalade = apprenant.malade
    ? apprenant.detailsMaladie?.trim() || "Signalée"
    : textes.nonMaladeLibelle;
  const blocMalade = ajusterTexteLong(texteMalade, {
    largeurMax: 222,
    tailleMax: tailles.valeurMaladeMax,
    tailleMaxMultiLignes: tailles.valeurMaladeMultiMax,
    tailleMin: tailles.valeurMaladeMin,
    maxLignes: 2,
    gras: apprenant.malade,
  });

  const largeurTexteMat = estimerLargeurTexte(texteMatricule, blocMat.taillePolice, true);
  const xDebutPointilleMat = Math.min(760, Math.round(250 + largeurTexteMat + 12));

  const blocSignature = ajusterTexteLong(config.signature, {
    largeurMax: 274,
    tailleMax: 21,
    tailleMin: 13,
    maxLignes: 1,
    gras: true,
  });

  const textePied = `${textes.signaturePrefixePied} ${config.contacts}`.trim();
  const blocPied = ajusterTexteLong(textePied, {
    largeurMax: 770,
    tailleMax: tailles.piedPage,
    tailleMin: 13,
    maxLignes: 1,
    gras: true,
  });

  const afficherLignesBloc = (
    bloc: ReturnType<typeof ajusterTexteLong>,
    x: number,
    yCentre: number,
    anchor: "middle" | "start",
    fill: string,
    gras: boolean,
  ) => {
    const interligne = bloc.taillePolice * 1.12;
    const debutY =
      bloc.lignes.length === 1
        ? yCentre + bloc.taillePolice * 0.34
        : yCentre - ((bloc.lignes.length - 1) * interligne) / 2 + bloc.taillePolice * 0.32;
    return bloc.lignes.map((ligne, i) => (
      <text
        key={i}
        x={x}
        y={debutY + i * interligne}
        textAnchor={anchor}
        fontFamily={font}
        fontSize={bloc.taillePolice}
        fontWeight={gras ? "700" : "500"}
        fill={fill}
      >
        {ligne}
      </text>
    ));
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${viewBox.largeur} ${viewBox.hauteur}`}
      style={{
        width: largeurCss ?? "100%",
        height: hauteurCss ?? "auto",
        display: "block",
        backgroundColor: couleurs.fond,
      }}
      role="img"
      aria-label={`Badge recto de ${nomAffiche} ${prenomAffiche}`}
    >
      <BordureEtFiligraneSvg logoDataUrl={logoDataUrl} />

      {/* Numéro d'ordre discret uniquement dans l'aperçu écran */}
      {typeof numeroOrdreApercu === "number" && (
        <g>
          <rect x={44} y={18} width={58} height={26} rx={13} fill="#E5E7EB" />
          <text
            x={73}
            y={36}
            textAnchor="middle"
            fontFamily={font}
            fontSize={16}
            fontWeight="700"
            fill="#374151"
          >
            #{numeroOrdreApercu}
          </text>
        </g>
      )}

      {/* Logo en-tête */}
      {logoDataUrl && (
        <image
          href={logoDataUrl}
          x={368}
          y={18}
          width={144}
          height={144}
          preserveAspectRatio="xMidYMid meet"
        />
      )}

      {/* Titre organisation */}
      <text
        x={xEnteteDebut}
        y={192}
        textAnchor="start"
        fontFamily={font}
        fontSize={fEntete}
        fill={couleurs.noir}
      >
        {textes.organisationLignePrefixe}
      </text>
      <rect x={xMotBox} y={165} width={wMot} height={36} fill={couleurs.vert} rx={2} />
      <text
        x={xMotBox + wMot / 2}
        y={192}
        textAnchor="middle"
        fontFamily={font}
        fontSize={fEntete}
        fontWeight="600"
        fill={couleurs.blanc}
      >
        {textes.organisationMotSurligne}
      </text>
      <text
        x={xSuffDebut}
        y={192}
        textAnchor="start"
        fontFamily={font}
        fontSize={fEntete}
        fill={couleurs.noir}
      >
        {textes.organisationLigneSuffixe}
      </text>

      {/* Bandeau sombre BADGE D'ACCÈS flanqué de 2 rectangles verts */}
      <rect x={88} y={214} width={704} height={100} fill={couleurs.sombre} />
      <rect x={88} y={214} width={38} height={100} fill={couleurs.vert} />
      <rect x={754} y={214} width={38} height={100} fill={couleurs.vert} />
      <text
        x={440}
        y={281}
        textAnchor="middle"
        fontFamily={font}
        fontSize={tailles.titreBadge}
        fontWeight="700"
        letterSpacing="2"
        fill={couleurs.blanc}
      >
        {textes.titreRecto}
      </text>

      {/* Cadre PHOTO à gauche */}
      <rect
        x={52}
        y={338}
        width={324}
        height={328}
        fill="none"
        stroke={couleurs.noir}
        strokeWidth={6}
      />
      <text
        x={214}
        y={512}
        textAnchor="middle"
        fontFamily={font}
        fontSize={34}
        fontWeight="600"
        letterSpacing="6"
        fill={couleurs.noir}
      >
        {textes.photoPlaceholder}
      </text>

      {/* Trois pastilles à droite : NOMS, PRÉNOMS, CLASSE */}
      <rect x={394} y={338} width={436} height={50} rx={25} fill={couleurs.vert} />
      <text
        x={612}
        y={371}
        textAnchor="middle"
        fontFamily={font}
        fontSize={tailles.libellePastille}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        NOMS :
      </text>
      {afficherLignesBloc(blocNom, 612, 415, "middle", couleurs.noir, true)}
      <line
        x1={414}
        y1={444}
        x2={810}
        y2={444}
        stroke={couleurs.grisPointille}
        strokeWidth={2.5}
        strokeDasharray="4,5"
      />

      <rect x={394} y={456} width={436} height={50} rx={25} fill={couleurs.vert} />
      <text
        x={612}
        y={489}
        textAnchor="middle"
        fontFamily={font}
        fontSize={tailles.libellePastille}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        PRÉNOMS :
      </text>
      {afficherLignesBloc(blocPrenom, 612, 533, "middle", couleurs.noir, true)}
      <line
        x1={414}
        y1={562}
        x2={810}
        y2={562}
        stroke={couleurs.grisPointille}
        strokeWidth={2.5}
        strokeDasharray="4,5"
      />

      <rect x={394} y={574} width={436} height={50} rx={25} fill={couleurPastilleClasse} />
      <text
        x={612}
        y={607}
        textAnchor="middle"
        fontFamily={font}
        fontSize={tailles.libellePastille}
        fontWeight="700"
        fill={couleurTexteClasse}
      >
        CLASSE :
      </text>
      {afficherLignesBloc(blocClasse, 612, 651, "middle", couleurs.noir, true)}
      <line
        x1={414}
        y1={680}
        x2={810}
        y2={680}
        stroke={couleurs.grisPointille}
        strokeWidth={2.5}
        strokeDasharray="4,5"
      />

      {/* Trois pastilles pleine largeur */}
      {/* MATRICULE */}
      <rect x={54} y={708} width={772} height={60} rx={30} fill={couleurs.vert} />
      <text
        x={84}
        y={746}
        textAnchor="start"
        fontFamily={font}
        fontSize={22}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        MATRICULE :
      </text>
      {afficherLignesBloc(blocMat, 250, 738, "start", couleurs.blanc, true)}
      {!apprenant.matriculeScolaire?.trim() && (
        <line
          x1={xDebutPointilleMat}
          y1={751}
          x2={796}
          y2={751}
          stroke={couleurs.blanc}
          strokeWidth={2.5}
          strokeDasharray="4,5"
        />
      )}

      {/* CONTACT PARENT */}
      <rect x={54} y={784} width={772} height={60} rx={30} fill={couleurs.vert} />
      <text
        x={84}
        y={822}
        textAnchor="start"
        fontFamily={font}
        fontSize={22}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        CONTACT PARENT :
      </text>
      {contactParent ? (
        afficherLignesBloc(blocContact, 326, 814, "start", couleurs.blanc, true)
      ) : (
        <line
          x1={326}
          y1={827}
          x2={796}
          y2={827}
          stroke={couleurs.blanc}
          strokeWidth={2.5}
          strokeDasharray="4,5"
        />
      )}

      {/* ÉTABLISSEMENT */}
      <rect x={54} y={860} width={772} height={60} rx={30} fill={couleurs.vert} />
      <text
        x={84}
        y={898}
        textAnchor="start"
        fontFamily={font}
        fontSize={22}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        ÉTABLISSEMENT :
      </text>
      {etablissement ? (
        afficherLignesBloc(blocEtab, 310, 890, "start", couleurs.blanc, true)
      ) : (
        <line
          x1={310}
          y1={903}
          x2={796}
          y2={903}
          stroke={couleurs.blanc}
          strokeWidth={2.5}
          strokeDasharray="4,5"
        />
      )}

      {/* MALADE + marqueur circulaire + détail ou Non signalé */}
      <rect x={92} y={940} width={452} height={54} rx={27} fill={couleurs.sombre} />
      <text
        x={516}
        y={975}
        textAnchor="end"
        fontFamily={font}
        fontSize={23}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        MALADE :
      </text>
      <circle
        cx={578}
        cy={967}
        r={23}
        fill={apprenant.malade ? couleurs.sombre : couleurs.blanc}
        stroke={couleurs.sombre}
        strokeWidth={5}
      />
      {apprenant.malade && (
        <path
          d="M 567 967 L 575 975 L 590 958"
          fill="none"
          stroke={couleurs.blanc}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {afficherLignesBloc(
        blocMalade,
        614,
        967,
        "start",
        apprenant.malade ? couleurs.noir : couleurs.grisTexte,
        apprenant.malade,
      )}

      {/* Signature CCRN à droite & pastille Année au centre */}
      <rect x={542} y={1054} width={286} height={46} rx={23} fill={couleurs.sombre} />
      {afficherLignesBloc(blocSignature, 685, 1077, "middle", couleurs.blanc, true)}

      <rect x={350} y={1112} width={180} height={44} rx={22} fill={couleurs.vert} />
      <text
        x={440}
        y={1142}
        textAnchor="middle"
        fontFamily={font}
        fontSize={24}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        {config.anneeLibelle}
      </text>

      {/* Pied de page Contacts */}
      <text
        x={440}
        y={1224}
        textAnchor="middle"
        fontFamily={font}
        fontSize={blocPied.taillePolice}
        fill={couleurs.noir}
      >
        <tspan fontWeight="400">{textes.signaturePrefixePied} </tspan>
        <tspan fontWeight="700">{config.contacts}</tspan>
      </text>
    </svg>
  );
}

/**
 * Composant SVG unique pour le VERSO (règlement intérieur), partagé entre aperçu écran et PDF vectoriel.
 */
export function BadgeVersoSvg({
  config,
  logoDataUrl,
  largeurCss,
  hauteurCss,
}: {
  config: ModeleBadgeConfig;
  logoDataUrl: string | null;
  largeurCss?: string;
  hauteurCss?: string;
}) {
  const { couleurs, polices, tailles, textes, viewBox } = BADGE_TEMPLATE;
  const font = polices.principale;

  const blocTitre = ajusterTexteLong(textes.titreVerso, {
    largeurMax: 730,
    tailleMax: tailles.reglementTitre,
    tailleMin: 15,
    maxLignes: 1,
    gras: true,
  });

  const miseEnPage = mettreEnPageReglementVerso(config.reglementTexte, {
    yDepart: 120,
    yMax: 1126,
    largeurMax: 756,
  });

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${viewBox.largeur} ${viewBox.hauteur}`}
      style={{
        width: largeurCss ?? "100%",
        height: hauteurCss ?? "auto",
        display: "block",
        backgroundColor: couleurs.fond,
      }}
      role="img"
      aria-label="Badge verso — Règlement intérieur des cours de remise à niveau"
    >
      <BordureEtFiligraneSvg logoDataUrl={logoDataUrl} />

      {/* Bandeau sombre arrondi du titre */}
      <rect x={54} y={24} width={772} height={60} rx={30} fill={couleurs.sombre} />
      <text
        x={440}
        y={54 + blocTitre.taillePolice * 0.34}
        textAnchor="middle"
        fontFamily={font}
        fontSize={blocTitre.taillePolice}
        fontWeight="700"
        fill={couleurs.blanc}
      >
        {blocTitre.lignes[0] ?? textes.titreVerso}
      </text>

      {/* Contenu du règlement intérieur */}
      {miseEnPage.lignes.map((ligne, idx) => (
        <text
          key={idx}
          x={58}
          y={ligne.y}
          textAnchor="start"
          fontFamily={font}
          fontSize={miseEnPage.taillePolice}
          fontWeight={ligne.introGrasItalique ? "700" : "400"}
          fontStyle={ligne.introGrasItalique ? "italic" : "normal"}
          fill={couleurs.noir}
        >
          {ligne.numeroGras ? (
            <>
              <tspan fontWeight="700">{ligne.numeroGras} </tspan>
              <tspan fontWeight="400">{ligne.texte}</tspan>
            </>
          ) : (
            ligne.texte
          )}
        </text>
      ))}

      {/* Signature bas droite */}
      <text
        x={818}
        y={1162}
        textAnchor="end"
        fontFamily={font}
        fontSize={tailles.signatureVerso}
        fontWeight="700"
        fill={couleurs.noir}
      >
        {textes.signatureVerso}
      </text>
    </svg>
  );
}
