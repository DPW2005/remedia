"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileDown,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { BadgeRectoSvg, BadgeVersoSvg } from "@/components/badges/badge-card-svg";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BADGE_TEMPLATE, type ModeleBadgeConfig } from "@/lib/badges/template";
import {
  calculerGrilleBadgesA4,
  decouperEnFeuillesA4,
  type BadgeApprenantItem,
  type EmplacementSlotA4,
} from "@/lib/badges/tri";

function ReperesCoupeOverlaySlot({
  slot,
  badgeW,
  badgeH,
  pageW,
  pageH,
}: {
  slot: EmplacementSlotA4;
  badgeW: number;
  badgeH: number;
  pageW: number;
  pageH: number;
}) {
  const x1 = slot.xMm;
  const y1 = slot.yMm;
  const x2 = slot.xMm + badgeW;
  const y2 = slot.yMm + badgeH;
  const dec = BADGE_TEMPLATE.reperesCoupe.decalageMm;
  const lon = BADGE_TEMPLATE.reperesCoupe.longueurMm;
  const pctX = (mm: number) => `${(mm / pageW) * 100}%`;
  const pctY = (mm: number) => `${(mm / pageH) * 100}%`;

  return (
    <svg
      viewBox={`0 0 ${pageW} ${pageH}`}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <g stroke={BADGE_TEMPLATE.couleurs.grisRepere} strokeWidth={0.35}>
        <line x1={x1 - dec - lon} y1={y1} x2={x1 - dec} y2={y1} />
        <line x1={x1} y1={y1 - dec - lon} x2={x1} y2={y1 - dec} />
        <line x1={x2 + dec} y1={y1} x2={x2 + dec + lon} y2={y1} />
        <line x1={x2} y1={y1 - dec - lon} x2={x2} y2={y1 - dec} />
        <line x1={x1 - dec - lon} y1={y2} x2={x1 - dec} y2={y2} />
        <line x1={x1} y1={y2 + dec} x2={x1} y2={y2 + dec + lon} />
        <line x1={x2 + dec} y1={y2} x2={x2 + dec + lon} y2={y2} />
        <line x1={x2} y1={y2 + dec} x2={x2} y2={y2 + dec + lon} />
      </g>
      <rect
        x={x1}
        y={y1}
        width={badgeW}
        height={badgeH}
        fill="none"
        stroke="#E5E7EB"
        strokeDasharray="1.5,1.5"
        strokeWidth={0.25}
      />
      {/* Marqueur CSS invisible utile uniquement si inspecté */}
      <desc>{`${pctX(x1)} ${pctY(y1)}`}</desc>
    </svg>
  );
}

function FeuilleA4Apercu({
  titre,
  lot,
  indexDebut,
  face,
  config,
  logoDataUrl,
  largeurPx,
}: {
  titre: string;
  lot: Array<BadgeApprenantItem | null>;
  indexDebut: number;
  face: "recto" | "verso";
  config: ModeleBadgeConfig;
  logoDataUrl: string | null;
  largeurPx: number;
}) {
  const geo = useMemo(
    () => calculerGrilleBadgesA4(config.largeurMm, config.hauteurMm, config.ecartMm),
    [config.largeurMm, config.hauteurMm, config.ecartMm],
  );
  const hauteurPx = Math.round((largeurPx * geo.pageHauteurMm) / geo.pageLargeurMm);
  const slots = face === "recto" ? geo.slotsRecto : geo.slotsVerso;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {titre}
      </span>
      <div
        className="relative shrink-0 overflow-hidden rounded-sm border bg-white shadow-md"
        style={{ width: `${largeurPx}px`, height: `${hauteurPx}px` }}
      >
        {slots.map((slot, i) => {
          const item = lot[i];
          return (
            <div key={`${face}-${i}`}>
              <ReperesCoupeOverlaySlot
                slot={slot}
                badgeW={geo.badgeLargeurMm}
                badgeH={geo.badgeHauteurMm}
                pageW={geo.pageLargeurMm}
                pageH={geo.pageHauteurMm}
              />
              <div
                className="absolute"
                style={{
                  left: `${(slot.xMm / geo.pageLargeurMm) * 100}%`,
                  top: `${(slot.yMm / geo.pageHauteurMm) * 100}%`,
                  width: `${(geo.badgeLargeurMm / geo.pageLargeurMm) * 100}%`,
                  height: `${(geo.badgeHauteurMm / geo.pageHauteurMm) * 100}%`,
                }}
              >
                {face === "recto" ? (
                  item ? (
                    <BadgeRectoSvg
                      apprenant={item}
                      config={config}
                      logoDataUrl={logoDataUrl}
                      numeroOrdreApercu={indexDebut + i + 1}
                      largeurCss="100%"
                      hauteurCss="100%"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-300">
                      Emplacement vide
                    </div>
                  )
                ) : (
                  <BadgeVersoSvg
                    config={config}
                    logoDataUrl={logoDataUrl}
                    largeurCss="100%"
                    hauteurCss="100%"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BadgePreviewDialog({
  ouvert,
  onOpenChange,
  mode,
  apprenantUnique,
  apprenantsFeuilles,
  config,
  logoDataUrl,
  resumeTri,
  peutExporter,
  onDemanderExport,
}: {
  ouvert: boolean;
  onOpenChange: (o: boolean) => void;
  mode: "unique" | "feuilles";
  apprenantUnique: BadgeApprenantItem | null;
  apprenantsFeuilles: readonly BadgeApprenantItem[];
  config: ModeleBadgeConfig;
  logoDataUrl: string | null;
  resumeTri: string;
  peutExporter: boolean;
  onDemanderExport?: () => void;
}) {
  const [pageIdx, setPageIdx] = useState(0);
  const [zoomPct, setZoomPct] = useState(75);
  const [affichageFace, setAffichageFace] = useState<"recto-verso" | "recto" | "verso">(
    "recto-verso",
  );

  const feuilles = useMemo(
    () => decouperEnFeuillesA4(apprenantsFeuilles),
    [apprenantsFeuilles],
  );
  const pageCourante = Math.min(pageIdx, Math.max(0, feuilles.length - 1));
  const lotCourant = feuilles[pageCourante] ?? [];

  // Base A4 largeur écran : 560px à 100%
  const largeurFeuillePx = Math.round((560 * zoomPct) / 100);
  const largeurBadgeUniquePx = Math.round((330 * zoomPct) / 100);

  return (
    <Dialog open={ouvert} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            {mode === "unique" && apprenantUnique
              ? `Aperçu du badge — ${apprenantUnique.nom} ${apprenantUnique.prenom}`
              : `Aperçu des feuilles A4 (${apprenantsFeuilles.length} badge(s) · ${feuilles.length} feuille(s))`}
          </DialogTitle>
          <DialogDescription>
            {mode === "unique"
              ? `Dimensions configurées : ${config.largeurMm} × ${config.hauteurMm} mm · Année ${config.anneeLibelle}`
              : `Mode Recto et verso (${feuilles.length * 2} pages PDF) · Tri appliqué : ${resumeTri} · Le numéro #n est affiché uniquement à l'écran.`}
          </DialogDescription>
        </DialogHeader>

        {/* Barre de contrôle zoom & navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoomPct((z) => Math.max(50, z - 15))}
              aria-label="Zoom arrière"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="min-w-12 text-center text-xs font-medium">{zoomPct}%</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoomPct((z) => Math.min(130, z + 15))}
              aria-label="Zoom avant"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>

          {mode === "feuilles" && feuilles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-md border bg-card p-0.5 text-xs">
                {(
                  [
                    ["recto-verso", "Recto + Verso"],
                    ["recto", "Recto seul"],
                    ["verso", "Verso seul"],
                  ] as const
                ).map(([val, lib]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAffichageFace(val)}
                    className={`cursor-pointer rounded px-2 py-1 ${
                      affichageFace === val
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {lib}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pageCourante === 0}
                  onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Précédente
                </Button>
                <span className="px-2 text-xs font-medium">
                  Feuille {pageCourante + 1} / {feuilles.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pageCourante >= feuilles.length - 1}
                  onClick={() => setPageIdx((p) => Math.min(feuilles.length - 1, p + 1))}
                >
                  Suivante
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Zone d'affichage défilante */}
        <div className="max-h-[66vh] overflow-auto rounded-md border bg-slate-100 p-4 dark:bg-slate-900">
          {mode === "unique" && apprenantUnique ? (
            <div className="flex flex-wrap items-start justify-center gap-6">
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Recto
                </span>
                <div
                  className="overflow-hidden rounded-sm border bg-white shadow-md"
                  style={{
                    width: `${largeurBadgeUniquePx}px`,
                    aspectRatio: `${config.largeurMm} / ${config.hauteurMm}`,
                  }}
                >
                  <BadgeRectoSvg
                    apprenant={apprenantUnique}
                    config={config}
                    logoDataUrl={logoDataUrl}
                    largeurCss="100%"
                    hauteurCss="100%"
                  />
                </div>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Verso (règlement intérieur)
                </span>
                <div
                  className="overflow-hidden rounded-sm border bg-white shadow-md"
                  style={{
                    width: `${largeurBadgeUniquePx}px`,
                    aspectRatio: `${config.largeurMm} / ${config.hauteurMm}`,
                  }}
                >
                  <BadgeVersoSvg
                    config={config}
                    logoDataUrl={logoDataUrl}
                    largeurCss="100%"
                    hauteurCss="100%"
                  />
                </div>
              </div>
            </div>
          ) : feuilles.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Aucun apprenant sélectionné pour l&apos;aperçu.
            </p>
          ) : (
            <div className="flex flex-wrap items-start justify-center gap-6">
              {(affichageFace === "recto-verso" || affichageFace === "recto") && (
                <FeuilleA4Apercu
                  titre={`Feuille ${pageCourante + 1} — Page Recto (A4)`}
                  lot={lotCourant}
                  indexDebut={pageCourante * 4}
                  face="recto"
                  config={config}
                  logoDataUrl={logoDataUrl}
                  largeurPx={largeurFeuillePx}
                />
              )}
              {(affichageFace === "recto-verso" || affichageFace === "verso") && (
                <FeuilleA4Apercu
                  titre={`Feuille ${pageCourante + 1} — Page Verso symétrique (A4)`}
                  lot={lotCourant}
                  indexDebut={pageCourante * 4}
                  face="verso"
                  config={config}
                  logoDataUrl={logoDataUrl}
                  largeurPx={largeurFeuillePx}
                />
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Fermer
          </Button>
          {mode === "feuilles" && peutExporter && onDemanderExport && apprenantsFeuilles.length > 0 && (
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onDemanderExport();
              }}
            >
              <FileDown className="h-4 w-4" />
              Exporter en PDF (Recto et verso)
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
