# Découvrir l'islam — Édition numérique intégrale

Version numérique de l'ouvrage _Découvrir l'islam_ de **Rachid Maach** (1ʳᵉ édition : 2020, libre de droits), conçue comme une application web statique installable (PWA) et lisible hors connexion.

## Fonctionnalités

- **Navigation structurée ou lecture continue** : accès par rubriques depuis le sommaire ou bascule vers le mode « Tout lire ».
- **Recherche instantanée** : recherche plein texte dans tout l'ouvrage avec surlignage des résultats (raccourci `/` pour cibler la recherche, `Échap` pour effacer).
- **Confort de lecture** : thème clair / sombre, ajustement de la taille du texte (`A-` / `A+`), barre de progression, bouton de retour en haut de page.
- **Reprise de lecture** : mémorisation locale du thème, de la taille de police et de la position de lecture (`localStorage`).
- **Application web (PWA) & hors ligne** : consultable hors connexion grâce au Service Worker (`sw.js`).
- **PDF source inclus** : lien direct vers l'ouvrage original (`fr-decouvrir-lislam-reseaux.pdf`, consultable en ligne uniquement).

## Sommaire de l'ouvrage

0. **Introduction**
1. **Comprendre l'islam**
2. **Qui est Allah ?**
3. **Le Prophète**
4. **Le Coran**
5. **Les croyances**
6. **Préjugés**
7. **Conclusion**

## Structure du projet

```text
.
├── index.html                     # Point d'entrée et structure de l'interface
├── styles.css                     # Feuille de styles (thèmes clair/sombre, responsive)
├── script.js                      # Routage, recherche, préférences, reprise de lecture et PWA
├── sw.js                          # Service Worker (cache hors connexion)
├── manifest.webmanifest           # Manifeste PWA
├── data/
│   └── content.js                 # Métadonnées et contenu intégral structuré par rubriques
├── fonts/                         # Polices locales (.woff2) : Plus Jakarta Sans & Cormorant Garamond
├── icons/                         # Icônes de l'application (favicon, Apple Touch, PWA 192/512)
└── fr-decouvrir-lislam-reseaux.pdf # PDF original de l'ouvrage
```

## Hébergement & mise à jour

Ce dépôt sert directement le site statique via **GitHub Pages**, sans étape de compilation ni dépendance externe.

- **Contenu et style** : les fichiers `index.html`, `styles.css`, `script.js` et `data/content.js` utilisent une stratégie _réseau d'abord_ dans `sw.js` (avec repli sur le cache en cas d'absence de réseau). Il n'est pas nécessaire de modifier `VERSION` dans `sw.js` lors d'une correction du texte ou des styles.

- **Service Worker** : incrémentez `VERSION` dans `sw.js` uniquement si vous modifiez `sw.js` ou les listes `CORE_FILES` / `OPTIONAL_FILES`.

## Licence & crédits

Contenu issu de l'ouvrage _Découvrir l'islam_ de Rachid Maach (1ʳᵉ édition : 2020, libre de droits).
