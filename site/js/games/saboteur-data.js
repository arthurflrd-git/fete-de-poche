/* Saboteur Express — contenus : lignes, gares, outils, tâches, phrases. Aucun accès au DOM. */
(function (global) {
  'use strict';
  global.SaboteurData = {
    WAGONS: [
      { id: 'chaudiere', n: 'Chaudière', g: 'Vapeur', a: 'à la chaudière', c: '#D9482B' },
      { id: 'atelier', n: 'Atelier', g: 'Mécanique', a: 'à l’atelier', c: '#C98A1B' },
      { id: 'poste', n: 'Voie', g: 'Voie', a: 'au poste de voie', c: '#2F7F6B' }
    ],
    // outils : même icône et même nom pour tout le monde ; seul le sous-titre change selon le rôle
    TOOLS: {
      vanne: { n: 'Vanne', bon: 'Remonte la jauge d’ici et bouche une fuite', mal: 'Ouvre une fuite lente ici (dans quelques secondes)' },
      etiquettes: { n: 'Étiquettes', bon: 'Les 2 prochaines livraisons d’ici seront sans défaut', mal: 'Les 2 prochaines livraisons d’ici auront un défaut' },
      frein: { n: 'Levier de frein', bon: 'Tout le monde livre mieux pendant 12 s', mal: 'Tout le monde livre moins bien pendant 12 s' },
      carnet: { n: 'Carnet', bon: 'Un vrai indice de plus à la prochaine gare', mal: 'Fausse un indice à la prochaine gare' },
      mano: { n: 'Manomètre', bon: 'Tu vois les vraies jauges et les fuites 12 s', mal: 'Une jauge ment à tout le monde 14 s' },
      fusible: { n: 'Fusibles', bon: 'Rallume la lumière et remonte tout un peu', mal: 'Coupe la lumière des jauges 9 s' }
    },
    TASKS: {
      charbon: { n: 'Charger le charbon', c: 'Glisse les 5 morceaux de charbon dans le feu. Rien d’autre !' },
      pression: { n: 'Régler la pression', c: 'Maintiens la vanne, lâche dans la zone verte.' },
      sifflet: { n: 'Coups de sifflet', c: 'Tire quand le repère passe sur une cloche.' },
      rouille: { n: 'Dérouiller', c: 'Frotte toute la rouille. Pas le hublot !' },
      boulons: { n: 'Serrer les boulons', c: 'Tourne chaque écrou jusqu’au clac. Pas plus loin !' },
      cables: { n: 'Rebrancher', c: 'Relie chaque câble à la prise du même signe.' },
      aiguillage: { n: 'Aiguillages', c: 'Ouvre les bons passages, puis envoie la draisine.' },
      colis: { n: 'Trier les colis', c: 'Envoie chaque colis dans la caisse de son signe.' },
      signaux: { n: 'Signaux lumineux', c: 'Regarde les lanternes, puis refais pareil.' },
      billets: { n: 'Poinçonner', c: 'Poinçonne seulement les billets identiques au modèle.' }
    },
    LINES: {
      montagne: { n: 'La Crémaillère des Neiges', d: 'Tunnels, lacets et chèvres têtues', evts: ['montee', 'tunnel', 'betes', 'gel'], bete: 'Des chèvres sur la voie !',
        gares: ['Belle-Crevasse', 'Col du Mouton Perdu', 'Fondue-les-Bains', 'Pic Sans Retour', 'Grand Sommet'] },
      cote: { n: 'Le Rapide des Falaises', d: 'Embruns, viaducs et mouettes', evts: ['tunnel', 'orage', 'betes', 'vent'], bete: 'Des mouettes plein la voie !',
        gares: ['Port-Mouette', 'Falaise-sur-Mer', 'Trou-d’Eau', 'La Bernique', 'Cap Terminus'] },
      desert: { n: 'L’Express des Canyons', d: 'Sable, mirages et chameaux', evts: ['sable', 'montee', 'betes', 'vent'], bete: 'Des chameaux sur la voie !',
        gares: ['Puits-Sec', 'Cactus-Ville', 'Mirage-les-Dunes', 'Gorge-aux-Vautours', 'Oasis Centrale'] }
    },
    EVTS: {
      montee: { n: 'Grosse montée', d: 'La vapeur baisse deux fois plus vite' },
      tunnel: { n: 'Tunnel !', d: 'On ne voit plus les jauges' },
      betes: { n: 'Sifflez tous !', d: 'Tapez sur le sifflet, tous ensemble' },
      gel: { n: 'Voie gelée', d: 'La voie s’abîme deux fois plus vite' },
      orage: { n: 'Orage', d: 'La voie s’abîme deux fois plus vite' },
      vent: { n: 'Vent dans le dos', d: 'Chaque livraison compte une fois et demie' },
      sable: { n: 'Tempête de sable', d: 'La mécanique s’use deux fois plus vite' }
    },
    // film final : ce que le saboteur a vraiment fait
    FILM: {
      bacle: ['a livré une pièce bien pourrie', 'a « réparé » avec du chewing-gum', 'a caché un vice dans sa livraison', 'a rendu un travail volontairement raté'],
      vanne: ['a ouvert une fuite en sifflotant'], etiquettes: ['a trafiqué les étiquettes des autres'], frein: ['a serré le frein en douce'],
      carnet: ['a réécrit le journal du train'], mano: ['a collé l’aiguille d’une jauge'], fusible: ['a dévissé les fusibles']
    },
    TITRES: [['liv', 'Bras droit du chauffeur'], ['prop', 'Doigts de fée'], ['def', 'Deux mains gauches'], ['flair', 'Fin limier']]
  };
})(typeof window !== 'undefined' ? window : globalThis);
