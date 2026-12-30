import { BADGE_TEMPLATE } from "./template";

export interface BlocTexteAjuste {
  lignes: string[];
  taillePolice: number;
}

/**
 * Estimation conservatrice de la largeur d'une chaîne à une taille de police donnée
 * (dans le repère SVG 880×1250), afin d'éviter tout débordement entre navigateur et PDFKit.
 */
export function estimerLargeurTexte(
  texte: string,
  taillePolice: number,
  gras = false,
): number {
  let poids = 0;
  for (const ch of texte) {
    if ("ilI.,:;!'|` ".includes(ch)) poids += 0.34;
    else if ("mwMW@#%&".includes(ch)) poids += 0.88;
    else if (ch >= "A" && ch <= "Z") poids += 0.68;
    else if (ch >= "0" && ch <= "9") poids += 0.58;
    else poids += 0.54;
  }
  return poids * taillePolice * (gras ? 1.07 : 1);
}

/**
 * Découpe un texte en lignes d'au plus `largeurMax`, en forçant la coupure de mots
 * anormalement longs si nécessaire.
 */
export function decouperEnLignes(
  texte: string,
  taillePolice: number,
  largeurMax: number,
  gras = false,
): string[] {
  const propre = texte.trim().replace(/\s+/g, " ");
  if (!propre) return [];

  const mots = propre.split(" ");
  const lignes: string[] = [];
  let courante = "";

  const couperMotLong = (mot: string): string[] => {
    const morceaux: string[] = [];
    let part = "";
    for (const ch of mot) {
      if (estimerLargeurTexte(part + ch, taillePolice, gras) > largeurMax && part.length > 0) {
        morceaux.push(part);
        part = ch;
      } else {
        part += ch;
      }
    }
    if (part) morceaux.push(part);
    return morceaux;
  };

  for (const mot of mots) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (estimerLargeurTexte(essai, taillePolice, gras) <= largeurMax) {
      courante = essai;
    } else if (estimerLargeurTexte(mot, taillePolice, gras) > largeurMax) {
      if (courante) {
        lignes.push(courante);
        courante = "";
      }
      const morceaux = couperMotLong(mot);
      for (let i = 0; i < morceaux.length - 1; i++) {
        lignes.push(morceaux[i]!);
      }
      courante = morceaux[morceaux.length - 1] ?? "";
    } else {
      if (courante) lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes;
}

/**
 * Ajuste automatiquement un texte long sur une largeur donnée :
 * 1) tente de le garder sur 1 ligne en réduisant la police jusqu'à `tailleMin`,
 * 2) sinon autorise jusqu'à `maxLignes` (défaut 2) en réduisant la police si nécessaire
 *    afin de ne jamais déborder du badge ou de la pastille.
 */
export function ajusterTexteLong(
  texte: string,
  options: {
    largeurMax: number;
    tailleMax: number;
    tailleMin: number;
    tailleMaxMultiLignes?: number;
    maxLignes?: number;
    gras?: boolean;
  },
): BlocTexteAjuste {
  const propre = texte.trim().replace(/\s+/g, " ");
  const maxLignes = options.maxLignes ?? 2;
  const gras = options.gras ?? false;

  if (!propre) {
    return { lignes: [], taillePolice: options.tailleMax };
  }

  // 1. Essai sur 1 seule ligne de tailleMax vers tailleMin
  for (let t = options.tailleMax; t >= options.tailleMin; t -= 0.5) {
    if (estimerLargeurTexte(propre, t, gras) <= options.largeurMax) {
      return { lignes: [propre], taillePolice: t };
    }
  }

  // 2. Passage sur maxLignes (ex. 2 lignes) en partant d'une taille lisible bornée par la hauteur du bloc
  const tailleDepartMulti = Math.min(
    Math.max(options.tailleMin, options.tailleMax - 2),
    options.tailleMaxMultiLignes ?? options.tailleMax,
  );
  for (let t = tailleDepartMulti; t >= options.tailleMin; t -= 0.5) {
    const lignes = decouperEnLignes(propre, t, options.largeurMax, gras);
    if (lignes.length <= maxLignes) {
      return { lignes, taillePolice: t };
    }
  }

  // 3. Dernier repli : tronquer proprement avec "…" à tailleMin sur maxLignes
  const t = options.tailleMin;
  const lignes = decouperEnLignes(propre, t, options.largeurMax, gras);
  if (lignes.length <= maxLignes) {
    return { lignes, taillePolice: t };
  }
  const conservees = lignes.slice(0, maxLignes);
  let derniere = conservees[maxLignes - 1] ?? "";
  while (
    derniere.length > 1 &&
    estimerLargeurTexte(`${derniere}…`, t, gras) > options.largeurMax
  ) {
    derniere = derniere.slice(0, -1);
  }
  conservees[maxLignes - 1] = `${derniere.trimEnd()}…`;
  return { lignes: conservees, taillePolice: t };
}

/**
 * Met chaque prénom en capitale initiale (ex. "jean-claude marie" -> "Jean-Claude Marie").
 */
export function formaterPrenomsBadge(prenom: string): string {
  return prenom
    .trim()
    .toLowerCase()
    .replace(/(^|[\s\-’'])(\p{L})/gu, (_, sep: string, lettre: string) => {
      return `${sep}${lettre.toUpperCase()}`;
    });
}

export interface ParagrapheReglement {
  type: "intro" | "article";
  numero?: string;
  texte: string;
}

/**
 * Analyse le texte brut du règlement intérieur (paramètre ADMIN) en introduction + articles numérotés.
 */
export function parserReglementBadge(texteBrut: string): ParagrapheReglement[] {
  const source = (texteBrut || BADGE_TEMPLATE.textes.reglementDefaut).trim();
  const lignes = source
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const resultat: ParagrapheReglement[] = [];
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i]!;
    const matchArticle = /^(\d+\.)\s*(.+)$/.exec(l);
    if (matchArticle) {
      resultat.push({
        type: "article",
        numero: matchArticle[1]!,
        texte: matchArticle[2]!.trim(),
      });
      continue;
    }

    if (i === 0 || /^introduction\s*:/i.test(l)) {
      const sansPrefixe = l
        .replace(/^introduction\s*:\s*/i, "")
        .replace(/^«\s*/, "")
        .replace(/\s*»$/, "")
        .trim();
      resultat.push({
        type: "intro",
        texte: sansPrefixe,
      });
    } else {
      resultat.push({
        type: "article",
        texte: l,
      });
    }
  }
  return resultat;
}

export interface LigneRendueVerso {
  y: number;
  texte: string;
  numeroGras?: string;
  introGrasItalique: boolean;
}

export interface MiseEnPageVersoCalculee {
  taillePolice: number;
  interligne: number;
  lignes: LigneRendueVerso[];
}

/**
 * Calcule les lignes et la taille de police du règlement pour qu'il tienne toujours dans le verso
 * au-dessus de la signature.
 */
export function mettreEnPageReglementVerso(
  texteBrut: string,
  options: {
    yDepart: number;
    yMax: number;
    largeurMax: number;
  },
): MiseEnPageVersoCalculee {
  const paragraphes = parserReglementBadge(texteBrut);

  for (let taille = 20; taille >= 11.5; taille -= 0.5) {
    const interligne = taille * 1.24;
    const ecartParagraphe = taille * 0.42;
    const lignesSortie: LigneRendueVerso[] = [];
    let y = options.yDepart;

    for (const p of paragraphes) {
      if (p.type === "intro") {
        const wraps = decouperEnLignes(p.texte, taille, options.largeurMax, true);
        for (const w of wraps) {
          lignesSortie.push({ y, texte: w, introGrasItalique: true });
          y += interligne;
        }
        y += ecartParagraphe;
      } else {
        const complet = p.numero ? `${p.numero} ${p.texte}` : p.texte;
        const wraps = decouperEnLignes(complet, taille, options.largeurMax, false);
        wraps.forEach((w, idx) => {
          if (idx === 0 && p.numero && w.startsWith(p.numero)) {
            lignesSortie.push({
              y,
              numeroGras: p.numero,
              texte: w.slice(p.numero.length).trimStart(),
              introGrasItalique: false,
            });
          } else {
            lignesSortie.push({
              y,
              texte: w,
              introGrasItalique: false,
            });
          }
          y += interligne;
        });
        y += ecartParagraphe * 0.72;
      }
    }

    if (y - ecartParagraphe <= options.yMax) {
      return { taillePolice: taille, interligne, lignes: lignesSortie };
    }
  }

  // Fallback minimal à 11 pt sans dépassement de yMax
  const tailleMin = 11;
  const interligne = tailleMin * 1.18;
  const lignesSortie: LigneRendueVerso[] = [];
  let y = options.yDepart;
  for (const p of paragraphes) {
    const complet = p.numero ? `${p.numero} ${p.texte}` : p.texte;
    const wraps = decouperEnLignes(complet, tailleMin, options.largeurMax, p.type === "intro");
    wraps.forEach((w, idx) => {
      if (y > options.yMax) return;
      if (idx === 0 && p.numero && w.startsWith(p.numero)) {
        lignesSortie.push({
          y,
          numeroGras: p.numero,
          texte: w.slice(p.numero.length).trimStart(),
          introGrasItalique: false,
        });
      } else {
        lignesSortie.push({
          y,
          texte: w,
          introGrasItalique: p.type === "intro",
        });
      }
      y += interligne;
    });
    y += 3;
  }
  return { taillePolice: tailleMin, interligne, lignes: lignesSortie };
}
