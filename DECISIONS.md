Deliverable: ui
Anchor: none

# Haunty Christmas : décisions (méthode pixelcore)

FRAME      640×360, échelle entière (le navigateur choisit le plus grand facteur qui tient). Caméra fixe par écran.
INPUT      des mots seulement : menu + 3 niveaux (boîte de nuit, château normand, cave), plateformer 2D à venir.
PLANES     fore (silhouette) · play · mid · far · sky : le MÊME modèle de profondeur pour tous les décors
           (le renderer est créé une fois avec le modèle de title.json).
DÉCORS     plans/briefs/*.json (édités à la main) → plans/*.json via refkit.mjs plan --brief (dépôt pixelcore).
LIGHT      chaque décor : une clé faible et froide (la nuit) + des lampes chaudes ou néon qui portent la lumière.
           Les lampes scintillent en paliers tenus de 0,1 s (src/backdrop.js flicker), jamais sur un sinus privé.
UI         dessinée dans drawUi, aux couleurs exactes : tons de src/ui-kit.js, un seul accent (or 0xffb040) sur l'élément focalisé.
AUDIO      tout est synthétisé (séquenceur du moteur), il n'y a aucun fichier. Bus music / sfx / ui réglés depuis les options.
PASSES     gi et sun sont coupées (?gi=1 remet les deux). Sous Chrome/Windows (ANGLE D3D11), compiler leurs shaders
           bloquait la page (gi) ou coûtait ~6 s (sun), pour un effet presque invisible sur ces décors (sun : ombres de la clé).
MOTEUR     une modification dans engine/gfx/shaders/composite.glsl.js : rimLight cherche le voisin puis calcule le résultat
           UNE fois, et main() l'appelle une seule fois. Image identique au pixel près, compilation sous D3D11 17 s → 8 s.
           Au total, le premier chargement sous Chrome/Windows passe de ~32 s à ~12 s.
BANNED     les sprite sheets, les images collées, Math.random.
