# Changelog — Remedia

Toutes les évolutions notables de l'application **Remedia** (CCRN · CRECK — COMTI) sont consignées dans ce fichier.

## [Non publié]

### Étape 0 — Socle et thème
- Initialisation du projet Next.js (App Router, TypeScript strict) sous le nom `remedia`.
- Configuration de Tailwind CSS v4 aux couleurs du CRECK (vert foncé sobre sur fond clair) et polices locales sans CDN (`@fontsource/inter`).
- Mise en place du squelette d'interface responsive (360 px, 768 px, 1280 px) avec navigation latérale, menu mobile et logo `/public/logo.png` (repli typographique « Remedia »).
- Configuration du `.gitignore` strict, `.env.example`, Vitest et pipeline CI GitHub Actions (`lint`, `typecheck`, `test`).
