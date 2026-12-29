# Licences des ressources externes

## Végétation (img/vegetation/nature-feuillage.webp, lagune-feuillage.webp)

Planches composées à partir de photos du site ambientCG (https://ambientcg.com), licence CC0 1.0
(domaine public : usage libre, sans obligation de citation, https://docs.ambientcg.com/license/).
Téléchargées le 2026-12-28, sans compte ni paiement ; seules les images composées sont dans le dépôt.

- Feuilles : LeafSet001, LeafSet005, LeafSet014, LeafSet022, LeafSet024
- Aiguilles de conifère : LeafSet019
- Écorce : Bark012

Les fleurs, les herbes et la neige sont dessinées par nos soins.

# Modèles de tiers servis par le jeu

## humains.js : corps, visages, cheveux, vêtements, chaussures

Dérivé des ressources du projet **MakeHuman** (MakeHuman Community), placées sous **CC0 1.0** (domaine public : aucune condition, usage commercial permis, sans compte ni paiement).

| Ressource | Source | Licence vérifiée |
|---|---|---|
| Corps de base, morphologies, squelette et poids | https://github.com/makehumancommunity/makehuman (`makehuman/data/3dobjs/base.obj`, `targets/macrodetails`, `rigs/default.mhskel`, `rigs/default_weights.mhw`) | `LICENSE.md`, section C, et `LICENSE.ASSETS.md` (texte CC0) à la racine du dépôt |
| Peaux, cheveux, sourcils, yeux, vêtements, chaussures | https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip | paquet « cc0 » ; chaque fichier `.mhclo` porte la mention « explicitly released as CC0 in september 2020 » |

Vérifié le 28 décembre 2026. Aucun code de MakeHuman (AGPL) n'est repris : seules les données le sont, et la conversion (`tools/gtc-humains.py`) est écrite pour ce jeu.

Modifications : remise à la pose de repos et aux proportions du jeu, maillages allégés en deux finesses, vêtements recoupés (manches, short, débardeur), textures ramenées à une seule image (détail sans couleur, teintée par le jeu). L'imprimé à fleurs est dessiné par `tools/gtc-humains.py`.

Ces personnages sont fictifs : aucune personne réelle n'est représentée.

Refaire le fichier : voir l'en-tête de `tools/gtc-humains.py`.
