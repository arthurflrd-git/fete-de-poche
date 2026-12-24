/* Bastion de Poche (id: bastion) — défense de tours coopérative pour 2 à 8 joueurs, un rôle chacun (fusionnés à moins de cinq).
 * Règles et robots : bastion-core.js · scène 3D : bastion-view.js · ici : interface du téléphone et déclaration du jeu.
 *
 * Interface : la carte en haut (à gauche en paysage), le panneau d'actions en bas (à droite). On touche un lieu, on choisit un geste.
 * Boutons « répétables » (marteau, clé, tir, récolte, canaliser) : on tape vite, ou on garde le doigt appuyé.
 */
(function (global) {
  'use strict';
  var C = global.BastionCore, INK = '#1E1A3A';
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* =============================== icônes (48 × 48, trait encre) =============================== */
  function I(b) { return '<svg viewBox="0 0 48 48" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + b + '</svg>'; }
  var STAR = 'M32 4 L35 12 L43 13 L37 18 L39 27 L32 22 L25 27 L27 18 L21 13 L29 12Z';
  var IC = {
    bois: I('<g transform="rotate(-18 24 24)"><rect x="6" y="15" width="32" height="18" rx="4" fill="#C98B56"/><ellipse cx="38" cy="24" rx="5" ry="9" fill="#F3D7A2"/><path d="M12 21 H24 M15 27 H28" stroke-width="2.2"/></g>'),
    pierre: I('<path d="M6 37 L11 20 L24 10 L37 17 L42 37Z" fill="#B3BCD3"/><path d="M24 10 L21 24 L11 20 M21 24 L30 37 M21 24 L37 17" stroke-width="2.2"/>'),
    eclats: I('<path d="M24 4 L37 19 L24 44 L11 19Z" fill="#C79BFF"/><path d="M11 19 H37 M24 4 L19 19 L24 44 L29 19Z" stroke-width="2.2"/>'),
    batir: I('<path d="M21 21 L10 39 L17 43 L27 24" fill="#C98B56"/><path d="M12 9 H33 L41 16 V23 H12Z" fill="#DCE3F0"/>'),
    inge: I('<path d="M33 6 A11 11 0 0 0 21 20 L6 35 L13 42 L28 27 A11 11 0 0 0 42 15 L34 19 L29 14Z" fill="#BFE9E4"/>'),
    def: I('<circle cx="24" cy="24" r="18" fill="#FFF"/><circle cx="24" cy="24" r="11" fill="#F26B5E"/><circle cx="24" cy="24" r="4" fill="#FFF"/>'),
    gest: I('<path d="M13 21 Q24 -2 35 21"/><path d="M6 20 H42 L37 41 H11Z" fill="#E3B074"/><path d="M8 28 H40 M18 21 L20 40 M30 21 L28 40" stroke-width="2.2"/><path d="M20 19 Q18 9 27 10 Q28 17 20 19Z" fill="#8CC152"/>'),
    spec: I('<path d="M7 41 L24 24" stroke-width="7"/><path d="M8 40 L23 25" stroke="#F3D7A2" stroke-width="2.4"/><path d="' + STAR + '" fill="#D9C2FF"/>'),
    // tours
    carotte: I('<path d="M40 8 Q30 6 24 14 L6 42 L34 24 Q42 18 40 8Z" fill="#FF8A2E"/><path d="M38 10 Q44 2 46 8 M38 10 Q34 0 40 2" stroke="#3E8E3A" stroke-width="4"/><path d="M22 22 L27 27 M16 31 L20 34" stroke-width="2.2"/>'),
    tarte: I('<path d="M7 26 H41 L36 39 H12Z" fill="#F2C078"/><path d="M5 26 Q8 14 16 18 Q20 8 28 16 Q38 12 43 26Z" fill="#FFF3F7"/><circle cx="24" cy="11" r="4.5" fill="#EE3D5A"/>'),
    givre: I('<circle cx="24" cy="22" r="17" fill="#D3F2FF"/><path d="M24 22 Q16 12 24 8 Q30 14 24 22 Q36 20 37 28 Q28 32 24 22 Q18 34 11 28 Q12 20 24 22Z" fill="#7FCBEA"/><path d="M18 43 H30"/>'),
    bobine: I('<path d="M14 42 H34 L31 26 H17Z" fill="#F5B82E"/><path d="M15 36 H33 M16 31 H32" stroke-width="2.2"/><circle cx="24" cy="17" r="11" fill="#FFE66D"/><path d="M17 12 L22 15 M31 12 L26 15 M20 21 H28"/><path d="M38 4 L34 11 H41 L37 18" stroke="#F26B5E"/>'),
    ruche: I('<path d="M12 42 Q6 34 12 29 Q8 22 15 18 Q14 9 24 8 Q34 9 33 18 Q40 22 36 29 Q42 34 36 42Z" fill="#FFCB4F"/><path d="M12 29 H36 M15 18 H33" stroke-width="2.2"/><circle cx="24" cy="35" r="4" fill="' + INK + '"/><ellipse cx="41" cy="10" rx="4.5" ry="3.4" fill="#FFD23F" stroke-width="2.4"/>'),
    baliste: I('<path d="M24 6 Q42 8 43 25 Q38 20 33.500 25 Q29 20 24 25 Q19 20 14.500 25 Q10 20 5 25 Q6 8 24 6Z" fill="#FF6FA5"/><path d="M24 6 V38 Q24 43 19 42 Q16 41 17 37"/>'),
    fanfare: I('<ellipse cx="24" cy="38" rx="16" ry="6" fill="#EE4D3D"/><path d="M8 22 V38 M40 22 V38"/><path d="M8 22 V37 Q24 47 40 37 V22" fill="#EE4D3D"/><ellipse cx="24" cy="22" rx="16" ry="6" fill="#FFF"/><path d="M14 29 L20 41 L26 30 L32 41 L38 28" stroke="#FFD23F" stroke-width="2.4"/><path d="M27 20 L41 6 M20 20 L8 7"/>'),
    // pièges
    barricade: I('<path d="M6 41 V15 L11 8 L16 15 V41Z M16 41 V13 L21 6 L27 13 V41Z M27 41 V15 L32 8 L38 15 V41Z" fill="#D59B63"/><path d="M4 22 H43 M4 33 H43" stroke-width="5"/><path d="M5 22 H42 M5 33 H42" stroke="#F3D7A2" stroke-width="1.600"/>'),
    goudron: I('<path d="M6 32 Q4 22 15 23 Q20 13 30 19 Q43 18 42 30 Q42 40 26 40 Q9 42 6 32Z" fill="#4A3D63"/><circle cx="18" cy="31" r="3" fill="#8E7CB5" stroke-width="2"/><circle cx="31" cy="28" r="4" fill="#8E7CB5" stroke-width="2"/>'),
    ressort: I('<path d="M10 42 H38 M12 36 L36 32 M12 28 L36 24 M36 32 L12 28 M12 36 L36 41 M36 24 L14 19"/><rect x="8" y="9" width="32" height="8" rx="4" fill="#F26B5E"/>'),
    billes: I('<circle cx="16" cy="30" r="10" fill="#4C8DE8"/><circle cx="33" cy="34" r="8" fill="#F5B82E"/><circle cx="30" cy="16" r="9" fill="#5DC25A"/><path d="M11 27 Q13 24 16 24 M26 12 Q28 10 31 11" stroke="#FFF" stroke-width="2.4"/>'),
    mine: I('<path d="M8 38 Q8 20 24 20 Q40 20 40 38Z" fill="#FF6FA5"/><path d="M4 39 H44"/><path d="M18 20 V14 H30 V20" fill="#FFD23F"/><path d="M8 12 L12 15 M24 3 V8 M40 12 L36 15" stroke="#4C8DE8"/><circle cx="19" cy="30" r="2" fill="#FFF" stroke-width="1.500"/><circle cx="30" cy="32" r="2" fill="#FFF" stroke-width="1.500"/>'),
    // pouvoirs
    braises: I('<path d="M24 4 Q40 18 38 31 Q36 44 24 44 Q11 44 10 31 Q10 24 16 18 Q18 25 22 25 Q26 16 24 4Z" fill="#FF8A3D"/><path d="M24 42 Q16 40 18 33 Q23 32 24 26 Q31 33 29 38 Q27 42 24 42Z" fill="#FFD23F" stroke-width="2"/>'),
    gel: I('<path d="M24 4 V44 M7 14 L41 34 M41 14 L7 34" stroke-width="8"/><path d="M24 5 V43 M8 14.500 L40 33.500 M40 14.500 L8 33.500" stroke="#BFF0FF" stroke-width="3.500"/><circle cx="24" cy="24" r="5" fill="#FFF"/>'),
    tornade: I('<path d="M6 9 Q24 2 42 9 Q43 16 24 17 Q10 17 11 21 Q14 26 34 23 Q36 29 24 30 Q17 31 19 34 Q22 37 30 35 Q29 41 22 44" fill="#DCE9FA"/>'),
    rosee: I('<path d="M20 5 Q34 22 32 31 Q30 41 20 41 Q9 41 8 31 Q7 22 20 5Z" fill="#7FE7B0"/><path d="M14 31 Q15 36 20 36" stroke="#FFF"/><path d="M38 6 V18 M32 12 H44" stroke="#3FAE6F" stroke-width="5"/>'),
    clairiere: I('<path d="M7 12 V42 M41 20 V42" stroke-width="5"/><path d="M7 16 L42 24 V33 L7 25Z" fill="#FFF"/><path d="M16 18 V27 M26 20.500 V29.500 M35 22.500 V31.500" stroke="#F26B5E" stroke-width="5"/>'),
    pont: I('<path d="M4 40 Q10 34 16 40 T28 40 T44 40" stroke="#3E9FD8" stroke-width="4"/><path d="M5 32 L20 12 L24 16 L12 34Z M43 32 L28 12 L24 16 L36 34Z" fill="#C98B56"/>'),
    ile: I('<path d="M4 41 Q2 14 22 8 Q38 5 42 18 Q34 13 29 19 Q24 27 44 41Z" fill="#7FCBEA"/><path d="M14 37 Q13 22 24 17" stroke="#FFF"/>'),
    tortue: I('<path d="M8 32 Q8 12 25 12 Q40 12 40 32Z" fill="#5DB08A"/><path d="M4 33 H42 M13 33 V40 M34 33 V40"/><circle cx="42" cy="24" r="4.5" fill="#9BD68B"/><path d="M18 14 L16 32 M30 13 L31 32 M10 23 H39" stroke-width="2.2"/>'),
    // gestes
    up: I('<path d="M24 5 L41 23 H31 V42 H17 V23 H7Z" fill="#FFD23F"/>'),
    over: I('<path d="M28 3 L9 27 H22 L18 45 L39 19 H26Z" fill="#FFF27A"/>'),
    patch: I('<path d="M8 42 V18 H14 V12 H20 V18 H28 V12 H34 V18 H40 V42Z" fill="#FFE9C9"/><path d="M24 23 V37 M17 30 H31" stroke="#F26B5E" stroke-width="5"/>'),
    ball: I('<circle cx="21" cy="28" r="15" fill="#5C5680"/><path d="M31 16 L37 10 M37 10 Q42 6 44 11" /><path d="M14 24 Q16 19 21 19" stroke="#FFF"/>'),
    net: I('<circle cx="24" cy="24" r="18" fill="#FFF3DC"/><path d="M12 12 L36 36 M36 12 L12 36 M24 6 V42 M6 24 H42" stroke-width="2.4"/>'),
    mark: I('<path d="M15 5 H33 V19 H42 L24 43 L6 19 H15Z" fill="#FF5A5A"/>'),
    shot: I('<path d="M6 42 L36 12"/><path d="M25 8 L43 5 L40 23Z" fill="#F26B5E"/><path d="M6 42 L8 33 M6 42 L15 40 M11 37 L13 28 M11 37 L20 35" stroke-width="2.4"/>'),
    axe: I('<path d="M12 42 L30 12" stroke-width="7"/><path d="M13 40 L29 14" stroke="#F3D7A2" stroke-width="2.4"/><path d="M22 14 Q28 2 42 8 Q44 22 34 26Z" fill="#DCE3F0"/>'),
    pick: I('<path d="M12 42 L28 16" stroke-width="7"/><path d="M13 40 L27 18" stroke="#F3D7A2" stroke-width="2.4"/><path d="M8 14 Q26 2 43 24 Q30 13 24 16 Q18 12 8 14Z" fill="#B3BCD3"/>'),
    elf: I('<path d="M24 3 L37 24 H11Z" fill="#F26B5E"/><path d="M12 24 H36 Q38 42 24 43 Q10 42 12 24Z" fill="#FFD9B8"/><circle cx="19" cy="31" r="1.800" fill="' + INK + '"/><circle cx="29" cy="31" r="1.800" fill="' + INK + '"/><path d="M20 37 Q24 40 28 37" stroke-width="2.4"/>'),
    sup: I('<path d="M7 17 L24 9 L41 17 V35 L24 43 L7 35Z" fill="#D59B63"/><path d="M7 17 L24 25 L41 17 M24 25 V43"/><path d="M15 13 L32 21 V28" stroke="#8CC152" stroke-width="4"/>'),
    mot: I('<path d="M7 19 L30 8 V38 L7 29Z" fill="#FFD23F"/><path d="M12 31 L15 42 H21 L19 34 M36 16 L42 12 M37 24 H44 M36 31 L42 35"/>'),
    chan: I('<circle cx="24" cy="24" r="18" fill="#E7D8FF"/><path d="M24 24 Q24 18 29 19 Q34 22 30 29 Q24 35 17 30 Q10 22 18 14 Q26 8 34 13" stroke="#7E4FD6" stroke-width="4"/>'),
    sell: I('<path d="M11 15 H37 L34 43 H14Z" fill="#FFB3A8"/><path d="M7 15 H41 M18 15 V8 H30 V15 M20 23 V35 M28 23 V35"/>'),
    next: I('<path d="M8 24 A16 16 0 1 1 14 36"/><path d="M6 14 L8 25 L18 21"/><circle cx="24" cy="24" r="4" fill="' + INK + '"/>'),
    zoom: I('<circle cx="20" cy="20" r="14" fill="#D3F2FF"/><path d="M30 30 L43 43" stroke-width="6"/><path d="M20 14 V26 M14 20 H26"/>'),
    bulle: I('<path d="M6 9 H42 V32 H24 L14 42 V32 H6Z" fill="#FFF"/><path d="M14 20 H14.100 M24 20 H24.100 M34 20 H34.100" stroke-width="5"/>'),
    ult: I('<path d="M24 2 L29 13 L41 8 L36 20 L47 25 L36 30 L40 42 L28 36 L23 47 L19 36 L7 41 L12 29 L1 24 L12 19 L8 7 L19 13Z" fill="#FF6FA5"/><circle cx="24" cy="25" r="7" fill="#FFD23F"/>'),
    libre: I('<circle cx="24" cy="24" r="18" fill="#FFF3DC"/><path d="M24 15 V33 M15 24 H33" stroke-width="5"/>'),
    piege: I('<path d="M5 34 L12 18 L19 34 L24 14 L30 34 L36 18 L43 34Z" fill="#DCE3F0"/><path d="M4 38 H44" stroke-width="5"/>')
  };
  // visage de chaque monstre (annonce de la vague)
  function face(k) {
    var c = global.BastionView.MOBCOL[k], e = '<circle cx="18" cy="24" r="4.500" fill="#FFF" stroke-width="2"/><circle cx="30" cy="24" r="4.500" fill="#FFF" stroke-width="2"/><circle cx="19" cy="25" r="1.600" fill="' + INK + '" stroke="none"/><circle cx="31" cy="25" r="1.600" fill="' + INK + '" stroke="none"/>', b = '<circle cx="24" cy="26" r="16" fill="' + c + '"/>', x = '';
    switch (k) {
      case 0: x = '<path d="M12 14 L9 5 L18 11 M36 14 L39 5 L30 11" fill="#FFE08A"/>' + b + e + '<path d="M16 33 H32 L29 37 L26 33 L23 37 L20 33" fill="#FFF" stroke-width="2"/>'; break;
      case 1: x = '<path d="M3 24 L12 18 V32Z" fill="#FFB02E"/><path d="M10 16 H34 L45 25 L34 34 H10Z" fill="#EE4D3D"/><circle cx="32" cy="16" r="5" fill="#FFF" stroke-width="2"/><circle cx="33" cy="16" r="1.700" fill="' + INK + '" stroke="none"/><path d="M6 37 Q24 30 44 38" stroke="' + c + '" stroke-width="7"/>'; break;
      case 2: x = '<path d="M7 26 Q7 7 24 7 Q41 7 41 26Z" fill="' + c + '"/><path d="M3 27 H45" stroke-width="5"/><path d="M12 29 H36 Q36 42 24 42 Q12 42 12 29Z" fill="#5C4A6E"/><circle cx="19" cy="34" r="2.600" fill="#FFE66D" stroke="none"/><circle cx="29" cy="34" r="2.600" fill="#FFE66D" stroke="none"/>'; break;
      case 3: x = '<ellipse cx="24" cy="16" rx="13" ry="14" fill="' + c + '"/><path d="M24 30 V34" stroke-width="2"/><circle cx="24" cy="39" r="7" fill="#A8794F"/><circle cx="21" cy="38" r="1.500" fill="' + INK + '"/><circle cx="27" cy="38" r="1.500" fill="' + INK + '"/>'; break;
      case 4: case 5: x = '<rect x="8" y="10" width="32" height="31" rx="8" fill="' + c + '"/>' + e + '<path d="M18 34 H30"/>'; break;
      case 6: x = b + '<path d="M12 14 Q24 2 36 14 Z" fill="#FFF"/><path d="M24 6 V13 M20.500 9.500 H27.500" stroke="#EE4D3D"/>' + e + '<path d="M20 33 Q24 36 28 33" stroke-width="2.400"/>'; break;
      case 7: x = '<path d="M10 24 L2 14 L14 16 M38 24 L46 14 L34 16" fill="' + c + '"/>' + b + e + '<path d="M18 34 L30 31"/>'; break;
      case 8: x = '<circle cx="24" cy="33" r="11" fill="' + c + '"/><path d="M3 23 Q6 4 24 4 Q42 4 45 23Z" fill="#FF6FA5"/><circle cx="20" cy="33" r="2" fill="#FFF" stroke="none"/><circle cx="28" cy="33" r="2" fill="#FFF" stroke="none"/>'; break;
      case 9: x = b + '<path d="M9 20 Q11 7 24 7 Q37 7 39 20Z" fill="#F5B82E"/><circle cx="24" cy="13" r="4" fill="#FFF7C9" stroke-width="2"/><circle cx="17" cy="27" r="2.200" fill="' + INK + '"/><circle cx="31" cy="27" r="2.200" fill="' + INK + '"/><ellipse cx="24" cy="33" rx="5" ry="3.600" fill="#FF9DB0" stroke-width="2"/>'; break;
      case 10: x = '<path d="M11 14 L10 4 L20 10 M37 14 L38 4 L28 10" fill="' + c + '"/>' + b + '<rect x="9" y="18" width="30" height="12" rx="6" fill="' + INK + '"/>' + e; break;
      case 11: x = '<rect x="12" y="13" width="24" height="31" rx="4" fill="' + c + '"/><path d="M24 13 Q24 6 32 5"/><circle cx="34" cy="5" r="3.500" fill="#FFD23F" stroke-width="2"/>' + e + '<path d="M19 35 H29"/>'; break;
      case 12: x = '<circle cx="24" cy="24" r="21" fill="' + c + '"/><path d="M7 24 Q24 10 41 24 Q38 42 24 42 Q10 42 7 24Z" fill="#D9365E"/><path d="M10 24 L14 30 L18 22 L22 28 L26 21 L30 28 L34 22 L38 28" fill="#FFF" stroke-width="2"/><circle cx="16" cy="11" r="4" fill="#FFF" stroke-width="2"/><circle cx="32" cy="11" r="4" fill="#FFF" stroke-width="2"/>'; break;
      case 13: x = '<path d="M4 16 Q8 2 24 2 Q40 2 44 16Z" fill="#8E5BD6"/><path d="M8 38 Q2 28 12 24 Q14 16 24 17 Q34 16 36 24 Q46 28 40 38 Q32 46 24 41 Q16 46 8 38Z" fill="' + c + '"/><path d="M14 26 L21 29 M34 26 L27 29"/><circle cx="24" cy="36" r="4" fill="#7A2E55"/>'; break;
      default: x = '<path d="M10 14 H38 V6 H10Z" fill="#C9D2E3"/><path d="M38 9 H46"/><circle cx="24" cy="24" r="12" fill="#E8B98A"/><rect x="6" y="34" width="36" height="12" rx="4" fill="' + c + '"/><circle cx="19" cy="23" r="2.200" fill="' + INK + '"/><circle cx="29" cy="23" r="2.200" fill="' + INK + '"/><path d="M18 30 H30" stroke-width="3.500"/>';
    }
    return I(x);
  }

  /* =============================== interface =============================== */
  var S = null;
  var HOWTO = { batir: 'Touche un rond clair sur la carte, puis choisis une tour.', inge: 'Touche une tour pour la bricoler. Améliore dès que tu peux.', def: 'Touche les monstres pour leur tirer dessus.', gest: 'Tape sur les arbres et les rochers. Ramasse les éclats violets.', spec: 'Choisis un pouvoir, puis touche la carte. Canalise pour recharger.' };
  var WHY = {
    coince: 'coincée, vite ta clé !', panne: 'en panne !', abime: 'à réparer', mieux: 'prête à monter de niveau', regle: 'un petit réglage ?', attends: 'Rien à bricoler pour l’instant.',
    chantier: 'Tape vite pour finir le chantier', construis: 'Touche un rond clair pour bâtir', piege: 'Un piège sur le chemin ?', marteau: 'Fabrique des barricades', eclats: 'Des éclats à ramasser !', lutin: 'Tu peux embaucher un lutin',
    coupe: 'Il faut du bois', creuse: 'Il faut de la pierre', tire: 'Touche les monstres !', calme: 'Calme plat… prépare-toi', zone: 'Ils sont groupés, vas-y !', canalise: 'Canalise pour recharger'
  };
  var CHIPS = { batir: [0, 1, 2, 7], inge: [1, 4, 6, 7], def: [6, 2, 4, 7], gest: [4, 3, 5, 7], spec: [2, 4, 0, 7] };

  function mount(el, ctx) {
    S = { ctx: ctx, el: el, snap: null, tab: null, sel: -1, arm: null, sheet: null, info: -1, sure: 0, zoom: false, more: false, ev: 0, er: 0, html: {}, hold: 0, sm: 1, tips: 0, reqSeen: {}, lastTap: null, taps: 0, T0: Date.now(), L: [] };
    el.innerHTML = '<div class="bs-map"></div><div class="bs-hud"><div class="bs-row1"></div><div class="bs-row2"></div><div class="bs-stack"></div></div><div class="bs-bub"></div><div class="bs-float"></div>' +
      '<div class="bs-crate"></div><div class="bs-panel"><div class="bs-res"></div><div class="bs-tabs"></div><div class="bs-acts"></div><div class="bs-reqs"></div></div><div class="bs-vote"></div><div class="bs-over"></div>';
    S.q = function (c) { return S.dom[c]; }; S.dom = {}; ['map', 'row1', 'row2', 'stack', 'bub', 'float', 'crate', 'panel', 'res', 'tabs', 'acts', 'reqs', 'vote', 'over'].forEach(function (k) { S.dom[k] = el.querySelector('.bs-' + k); });
    S.V = global.BastionView.create(el, ctx);
    S.hud = global.Party3D.hud(el, ctx);
    on(S.dom.map, 'pointerdown', function (e) { e.preventDefault(); var r = S.dom.map.getBoundingClientRect(); mapTap(e.clientX - r.left, e.clientY - r.top); });
    on(el, 'pointerdown', function (e) { var b = e.target.closest && e.target.closest('[data-a]'); if (!b || b.tagName === 'CANVAS') return; e.preventDefault(); press(b.getAttribute('data-a'), b, e); });
    ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { on(global, n, release); });
    on(el, 'contextmenu', function (e) { e.preventDefault(); });
    on(el, 'touchmove', function (e) { if (e.cancelable && !(e.target.closest && e.target.closest('.bs-scroll'))) e.preventDefault(); }, { passive: false });
    on(global, 'keydown', key);
  }
  function on(t, n, f, o) { t.addEventListener(n, f, o); S.L.push([t, n, f, o]); }
  function unmount() {
    if (!S) return;
    release(); S.L.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
    S.V.dispose(); S.hud.dispose(); clearTimeout(S.sureT); S.el.innerHTML = ''; S = null;
  }
  function set(k, h) { if (S.html[k] === h) return false; S.html[k] = h; S.dom[k].innerHTML = h; return true; }
  function send(m) { if (S && !S.ctx.spectating) S.ctx.send(m); }
  function snd(k) {
    var c = S.ctx;
    if (k === 'ham') c.tone(170 + (S.taps++ % 3) * 25, 0.05, 'square'); else if (k === 'fix') c.tone(420 + (S.taps++ % 4) * 60, 0.05, 'triangle'); else if (k === 'shot') c.tone(700, 0.04, 'sawtooth'); else if (k === 'har0') c.tone(210, 0.06, 'triangle'); else if (k === 'har1') c.tone(520, 0.04, 'square'); else if (k === 'chan') c.tone(330 + (S.taps++ % 5) * 55, 0.09, 'sine'); else c.sfx(k);
  }
  function note(t, bad) { S.hud.note(t, 1700); if (bad) { S.ctx.sfx('error'); S.ctx.vibrate(25); } }

  /* ---- toucher la carte ---- */
  function select(l, quiet) {
    if (S.sel !== l) { S.sel = l; S.sheet = null; S.info = -1; S.sure = 0; S.V.preview(-1); if (!quiet) S.ctx.sfx('tap'); }
    S.V.select(l); panel();
  }
  function setTab(r) { if (S.tab === r) return; S.tab = r; S.arm = null; S.sheet = null; S.info = -1; S.sure = 0; S.more = false; S.V.tab(r); S.V.preview(-1); panel(); }
  function have(r) { return S.snap.r && S.snap.r.indexOf(r) >= 0; }
  function tower(i) { var a = S.snap.S; for (var k = 0; k < a.length; k++) if (a[k][0] === i) return a[k]; return null; }
  function trap(i) { var a = S.snap.B; for (var k = 0; k < a.length; k++) if (a[k][0] === i) return a[k]; return null; }
  function playing() { return S.snap && S.snap.E && S.snap.r.length && ['prep', 'wave', 'vote'].indexOf(S.snap.ph) >= 0 && !S.ctx.spectating; }
  function mapTap(px, py) {
    if (!playing()) return;
    var t = S.V.tap(px, py); if (!t) return;
    var tab = S.tab, d = function (o) { return o ? o.d : 1e9; };
    if (S.arm) {   // un pouvoir ou un tir spécial attend sa cible
      var A = S.arm, x = t.x, z = t.z; if ((A.t === 'net' || A.t === 'mark') && t.mob) { x = t.mob.x; z = t.mob.z; }
      send(merge(A.m, { x: x, z: z })); S.V.aimFx(x, z, A.r || 1.5, '#FFFFFF'); S.arm = null; snd('whoosh'); S.ctx.vibrate(20); panel(); return;
    }
    if (tab === 'def' && t.mob) { S.lastTap = t; send({ t: 'shot', x: t.mob.x, z: t.mob.z }); snd('shot'); return; }
    if (t.loot && (tab === 'gest' || d(t.loot) < Math.min(d(t.slot), d(t.spot), d(t.node)))) { send({ t: 'loot', i: t.loot.id }); snd('ding'); S.ctx.vibrate(10); return; }
    if (tab === 'gest' && t.node && d(t.node) < d(t.slot)) { harvest(t.node.id); return; }
    var free = t.slot && !tower(t.slot.id);
    if (tab === 'batir') { var b = d(t.slot) <= d(t.spot) + 8 ? t.slot : t.spot; if (b && d(b) < 1e8) { var w = b.id < 40 ? tower(b.id) : null; select(b.id); if (w && w[7] < 100) act('ham'); return; } }
    else if (t.slot && !free && d(t.slot) < d(t.base)) {
      if (tab !== 'inge' && tab !== 'gest' && have('inge')) setTab('inge');
      if (S.tab === 'inge') { select(t.slot.id, true); act('fix'); } else select(t.slot.id); return;
    } else if ((free || t.spot) && have('batir') && (tab !== 'def' || !S.snap.E.length)) { setTab('batir'); select(free && d(t.slot) <= d(t.spot) + 8 ? t.slot.id : t.spot ? t.spot.id : t.slot.id); return; }
    if (t.node && have('gest')) { setTab('gest'); harvest(t.node.id); return; }
    if (t.base) { select(99); return; }
    if (tab === 'def') { send({ t: 'shot', x: t.x, z: t.z }); snd('shot'); return; }
    if (tab === 'spec') { note('Choisis d’abord un pouvoir'); return; }
    if (free || t.spot) { select(free ? t.slot.id : t.spot.id); return; }
    if (S.sel >= 0) select(-1);
  }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  function harvest(l) { var k = C.map(S.snap.m).nodes[l - 60].k; send({ t: 'har', s: l }); snd('har' + k); S.ctx.vibrate(8); }

  /* ---- boutons ---- */
  var HOLD = { ham: 1, fix: 1, shot: 1, har0: 1, har1: 1, chan: 1, box: 1 };
  function press(a, b, e) {
    var s = S.snap; if (!s) return;
    b.classList.add('press'); setTimeout(function () { b.classList.remove('press'); }, 130);
    act(a);
    if (HOLD[a]) { release(); S.holdP = e ? e.pointerId : null; S.hold = setInterval(function () { if (S && playing()) act(a, true); else release(); }, 240); }
  }
  function release() { if (S && S.hold) { clearInterval(S.hold); S.hold = 0; } }
  function arm(t, m, r, auto) {
    if (S.arm && S.arm.t === t && S.arm.m.k === m.k) { S.arm = null; send(auto || m); snd('whoosh'); S.ctx.vibrate(20); }   // deuxième appui : visée automatique
    else { S.arm = { t: t, m: m, r: r }; S.ctx.sfx('tap'); }
  }
  function ready(k) { return S.snap.c[C.CDS.indexOf(k)] === 0; }
  function act(a, rep) {
    var s = S.snap, l = S.sel, t = l >= 0 && l < 40 ? tower(l) : null, p = a.split(':'), n = +p[1];
    switch (p[0]) {
      case 'role': send({ t: 'role', r: p[1] }); S.ctx.sfx('tap'); break;
      case 'tab': setTab(p[1]); S.ctx.sfx('tap'); break;
      case 'vote': send({ t: 'vote', w: s.w, i: n }); S.ctx.sfx('ding'); S.ctx.vibrate(20); break;
      case 'rdy': send({ t: 'rdy' }); S.ctx.sfx('join'); break;
      case 'ult': send({ t: 'ult' }); S.ctx.sfx('go'); S.ctx.vibrate(40); break;
      case 'box': send({ t: 'box' }); if (!rep || S.taps % 2) snd('ham'); S.ctx.vibrate(8); break;
      case 'zoom': S.zoom = !S.zoom; S.V.zoom(S.zoom); S.ctx.sfx('tap'); break;
      case 'next': next(); break;
      case 'bul': bubble(n); break;
      case 'req': ask(n); break;
      case 'more': S.more = !S.more; S.ctx.sfx('tap'); break;
      case 'back': S.sheet = null; S.info = -1; S.V.preview(-1); S.ctx.sfx('tap'); if (S.tab === 'batir') select(-1, true); break;
      case 'build':
        if (S.info !== n && !S['k' + n]) { S.info = n; S.V.preview(n); S.ctx.sfx('tap'); break; }
        send({ t: 'build', s: l, k: n }); S['k' + n] = 1; S.info = -1; S.V.preview(-1); snd('ham'); S.ctx.vibrate(20); break;
      case 'trap':
        if (S.info !== n && !S['p' + n]) { S.info = n; S.ctx.sfx('tap'); break; }
        send({ t: 'trap', s: l, k: n }); S['p' + n] = 1; S.info = -1; snd('ham'); S.ctx.vibrate(20); break;
      case 'ham': send(l >= 0 && l < 60 ? { t: 'ham', s: l } : { t: 'ham' }); snd('ham'); S.ctx.vibrate(8); break;
      case 'free': jump(function (M) { for (var i = 0; i < M.slots.length; i++) if (!tower(i)) return i; return -1; }, 'Tous les emplacements sont pris'); break;
      case 'path': jump(function (M) { for (var i = 0; i < M.spots.length; i++) { var j = (i + (S.pi || 0)) % M.spots.length; if (!trap(j)) { S.pi = j + 1; return 40 + j; } } return -1; }, 'Tous les pièges sont posés'); break;
      case 'sell':
        if (!S.sure) { S.sure = 1; clearTimeout(S.sureT); S.sureT = setTimeout(function () { if (S) { S.sure = 0; panel(); } }, 2600); S.ctx.sfx('alert'); break; }
        S.sure = 0; send({ t: l >= 40 ? 'untrap' : 'sell', s: l }); S.ctx.sfx('bad'); break;
      case 'fix': if (!t) { next(); t = S.sel >= 0 && S.sel < 40 ? tower(S.sel) : null; if (!t) break; } send({ t: 'fix', s: S.sel }); snd('fix'); S.ctx.vibrate(8); break;
      case 'patch': send({ t: 'fix', s: 99 }); snd('fix'); break;
      case 'up': if (!t) { next(); break; } if (t[2] >= 2) { S.sheet = 'spec'; S.ctx.sfx('tap'); break; } send({ t: 'up', s: l }); snd('play'); S.ctx.vibrate(20); break;
      case 'spec': send({ t: 'up', s: l, k: n }); S.sheet = null; snd('play'); S.ctx.vibrate(30); break;
      case 'over': if (!t) { next(); break; } send({ t: 'over', s: l }); snd('whoosh'); S.ctx.vibrate(30); break;
      case 'shot': send({ t: 'shot' }); snd('shot'); break;
      case 'ball': if (!ready('ball')) { note(C.ERR.recharge); break; } arm('ball', { t: 'ball' }, 1.9); break;
      case 'net': if (!ready('net')) { note(C.ERR.recharge); break; } arm('net', { t: 'net' }, 1.5); break;
      case 'mark': if (!ready('mark')) { note(C.ERR.recharge); break; } arm('mark', { t: 'mark' }, 1); break;
      case 'pow': if (!ready('p' + n)) { note(C.ERR.recharge); break; } arm('pow', { t: 'pow', k: n }, C.POWERS[n].r); break;
      case 'mech': send({ t: 'mech' }); snd('whoosh'); S.ctx.vibrate(40); break;
      case 'chan': send({ t: 'chan' }); snd('chan'); break;
      case 'har0': case 'har1': send({ t: 'har', k: +p[0].slice(3) }); snd(p[0]); S.ctx.vibrate(8); break;
      case 'hire': send({ t: 'hire' }); snd('join'); break;
      case 'mot': send({ t: 'mot' }); snd('fanfare'); break;
      case 'sup': if (!t) { note('Touche d’abord la tour à livrer'); break; } send({ t: 'sup', s: l }); snd('play'); break;
      case 'work': send({ t: 'work', d: n }); S.ctx.sfx('tap'); break;
    }
    panel();
  }
  function jump(f, none) { var l = f(C.map(S.snap.m)); if (l < 0) { note(none); return; } select(l); }
  function next() {   // la cible la plus utile pour mon rôle
    var s = S.snap, g = C.suggest(s, S.tab), M = C.map(s.m), i, a;
    if (S.tab === 'batir') { if (g.s === S.sel || g.t === 'ham' && g.s === undefined) { act('path'); return; } if (g.s !== undefined) select(g.s); return; }
    if (S.tab === 'gest') { a = s.S.length ? s.S[(S.ni = (S.ni || 0) + 1) % s.S.length][0] : -1; if (a >= 0) select(a); return; }
    if (S.tab === 'inge') { if (g.s !== undefined && g.s !== S.sel) { select(g.s); return; } a = s.S.slice().sort(function (x, y) { return x[2] * 100 + x[6] - y[2] * 100 - y[6]; }); for (i = 0; i < a.length; i++) if (a[i][0] !== S.sel) { select(a[i][0]); return; } if (!a.length) note('Aucune tour pour l’instant'); return; }
    void M; note(S.tab === 'def' ? 'Touche un monstre sur la carte' : 'Choisis un pouvoir, puis la carte');
  }
  function ask(k) {
    var R = C.REQS[k], s = S.snap, l = S.sel, M = C.map(s.m);
    if (R.at && l < 0 && k === 5 && s.E.length) { var b = null, bv = -1; s.E.forEach(function (e) { if (e[2] < 50 && e[3] / M.paths[e[2]].len > bv) { bv = e[3] / M.paths[e[2]].len; b = e; } }); if (b) { var o = C.mobPos(M, b[1], b[2], b[3] / 10, b[0], {}), bd = 1e9; M.spots.forEach(function (q, i) { var d = Math.hypot(q.x - o.x, q.z - o.z); if (d < bd) { bd = d; l = 40 + i; } }); } }
    if (R.at && l < 0 && (k === 2 || k === 3)) { var g = C.suggest(s, 'inge'); if (g.s !== undefined) l = g.s; }
    if (R.at && l < 0 && k === 4) { for (var i = 0; i < M.slots.length && l < 0; i++) if (!tower(i)) l = i; }
    send({ t: 'req', k: k, s: l }); S.ctx.sfx('join'); S.ctx.vibrate(15); S.more = false; note('Envoyé : « ' + R.t + ' »');
  }
  function bubble(id) {   // toucher la demande d'un autre : on y va directement
    var q = (S.snap.Q || []).filter(function (x) { return x[0] === id; })[0]; if (!q) return; var R = C.REQS[q[2]];
    if (R.role && have(R.role)) setTab(R.role);
    if (q[3] >= 0) select(q[3]); S.ctx.sfx('tap');
  }
  function key(e) {
    if (!S || !S.snap || e.repeat || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName || ''))) return;
    var k = e.key, b;
    if (/^[1-9]$/.test(k)) { b = S.dom[S.snap.ph === 'roles' ? 'over' : S.html.vote ? 'vote' : 'acts'].querySelectorAll('[data-a]')[+k - 1]; if (b) act(b.getAttribute('data-a')); }
    else if (k === 'Tab') { e.preventDefault(); if (playing()) next(); }
    else if (k === ' ') { e.preventDefault(); if (playing()) { b = S.dom.acts.querySelector('[data-a]'); if (b) act(b.getAttribute('data-a')); } }
    else if (k === 'Enter' && S.snap.ph === 'prep') act('rdy');
  }

  /* ---- panneau d'actions ---- */
  function costH(c) { var R = S.snap.R || [0, 0, 0], h = ''; ['bois', 'pierre', 'eclats'].forEach(function (k, i) { if (c[i]) h += '<i class="c' + (R[i] < c[i] ? ' no' : '') + '">' + IC[k] + c[i] + '</i>'; }); return '<span class="cost">' + (h || 'gratuit') + '</span>'; }
  function cdv(k) { return S.snap.c ? S.snap.c[C.CDS.indexOf(k)] / 10 : 0; }
  function B(a, ic, l, o) {
    o = o || {}; var cd = o.cd || 0;
    return '<button class="bs-b' + (o.cls ? ' ' + o.cls : '') + (o.off ? ' off' : '') + (cd > 0 ? ' wait' : '') + (o.on ? ' on' : '') + '" data-a="' + a + '" aria-label="' + esc(l) + '">' + (cd > 0 ? '<em class="cd">' + Math.ceil(cd) + '</em>' : '') + (o.badge !== undefined ? '<em class="bd">' + o.badge + '</em>' : '') +
      '<span class="ic">' + IC[ic] + '</span><b>' + l + '</b>' + (o.sub || '') + (o.bar !== undefined ? '<u><s style="width:' + o.bar + '%"></s></u>' : '') + '</button>';
  }
  function panel() {
    var s = S && S.snap; if (!s || !s.E || !s.r.length) return;
    if (!S.tab || !have(S.tab)) { S.tab = null; setTab(s.r[0]); return; }
    var tab = S.tab, l = S.sel, t = l >= 0 && l < 40 ? tower(l) : null, tr = l >= 40 && l < 60 ? trap(l - 40) : null, h = '', cls = 'n4', txt = '', sheet = false, i, M = C.map(s.m), RO = C.ROLE[tab];
    if (l >= 0 && l < 40 && !t && tab !== 'batir') txt = 'Emplacement libre';
    if (tab === 'batir') {
      if (l >= 0 && l < 40 && !t) {
        sheet = true; cls = 'n4 two'; txt = S.info >= 0 ? C.TOWERS[S.info].t + ' <b>Touche encore.</b>' : 'Quelle tour ici ?';
        C.TOWERS.forEach(function (T, k) { var c = C.cost(s, 'build', k); h += B('build:' + k, T.id, T.s, { sub: costH([c[0], c[1], 0]), badge: c[2] ? IC.eclats + c[2] : undefined, off: C.lack(s.R, c), on: S.info === k, cls: 'card' }); });
        h += B('back', 'next', 'Retour', { cls: 'card dim' });
      } else if (l >= 40 && l < 60 && !tr) {
        sheet = true; cls = 'n3 two'; txt = S.info >= 0 ? C.TRAPS[S.info].t + ' <b>Touche encore.</b>' : 'Quel piège sur le chemin ?';
        C.TRAPS.forEach(function (T, k) { var c = C.cost(s, 'trap', k); h += B('trap:' + k, T.id, k === 4 ? 'Mine' : T.n, { badge: c[2] ? IC.eclats + c[2] : undefined, sub: k ? costH([c[0], c[1], 0]) : '<span class="cost">réserve : ' + s.bk[0] + '</span>', off: k ? C.lack(s.R, c) : !s.bk[0], on: S.info === k, cls: 'card' }); });
        h += B('back', 'next', 'Retour', { cls: 'card dim' });
      } else {
        h = B('ham', 'batir', 'Marteau', { cls: 'main', badge: '×' + s.bk[0], bar: t && t[7] < 100 ? t[7] : s.bk[0] >= 3 ? 100 : s.bk[1] }) + B('free', 'libre', 'Bâtir') + B('path', 'piege', 'Piéger') + B('sell', 'sell', S.sure ? 'Sûr ?' : 'Démonter', { off: !(t || tr), cls: S.sure ? 'alert' : '' });
        txt = t ? towerTxt(t) : tr ? C.TRAPS[tr[1]].n + ' · ' + tr[2] + ' %' : advice(tab);
      }
    } else if (tab === 'inge') {
      if (S.sheet === 'spec' && t && t[2] >= 2) {
        sheet = true; cls = 'n2 big'; txt = t[2] === 3 ? 'Changer de spécialité' : 'Niveau 3 : choisis sa spécialité'; var c3 = t[2] === 3 ? C.cost(s, 'spec', t[1]) : C.cost(s, 'up', t[1], 2);
        for (i = 1; i < 3; i++) { var sp = C.TOWERS[t[1]].sp[i - 1]; h += '<button class="bs-b wide' + (t[3] === i ? ' on' : '') + (C.lack(s.R, c3) ? ' off' : '') + '" data-a="spec:' + i + '"><b>' + sp[0] + '</b><small>' + sp[1] + '</small>' + (t[3] === i ? '<span class="cost">actuelle</span>' : costH(c3)) + '</button>'; }
        h += B('back', 'next', 'Retour', { cls: 'dim' });
      } else {
        var cu = t ? C.cost(s, t[2] === 3 ? 'spec' : 'up', t[1], t[2]) : null, pc = C.patchCost(s.I[6]);
        h = B('fix', 'inge', 'Bricoler', { cls: 'main', bar: t ? (t[4] < 100 ? t[4] : t[6]) : undefined }) + B('up', 'up', t && t[2] === 3 ? 'Spécialité' : 'Améliorer', { sub: cu ? costH(cu) : '', off: t && (t[7] < 100 || C.lack(s.R, cu)) }) + B('over', 'over', 'Surcharge', { cd: cdv('over') }) + B('patch', 'patch', 'Bastion', { sub: s.hp < s.mh ? costH(pc) : '<span class="cost">intact</span>', cd: cdv('patch'), off: s.hp >= s.mh || C.lack(s.R, pc) });
        txt = t ? towerTxt(t) : advice(tab);
      }
    } else if (tab === 'def') {
      h = B('shot', 'shot', 'Tir auto', { cls: 'main', badge: s.am, bar: Math.round(s.am / 6 * 100), off: !s.am }) + B('ball', 'ball', 'Boulet', { cd: cdv('ball'), on: S.arm && S.arm.t === 'ball' }) + B('net', 'net', 'Filet', { cd: cdv('net'), on: S.arm && S.arm.t === 'net' }) + B('mark', 'mark', 'Marquer', { cd: cdv('mark'), on: S.arm && S.arm.t === 'mark' });
      txt = S.arm ? { ball: 'Boulet : touche une zone (ou encore le bouton).', net: 'Filet : touche un monstre. Il attrape les volants !', mark: 'Marque : les tours viseront ce monstre.' }[S.arm.t] : advice(tab);
    } else if (tab === 'gest') {
      var hc = C.hireCost(s, s.I[4]), max = s.I[2] + s.I[3] >= 10; cls = 'n5';
      h = B('har0', 'axe', 'Couper', { cls: 'main', off: !nodeOk(0) }) + B('har1', 'pick', 'Creuser', { cls: 'main', off: !nodeOk(1) }) + B('hire', 'elf', 'Lutin +1', { sub: max ? '<span class="cost">complet</span>' : costH(hc), off: max || C.lack(s.R, hc) }) + B('sup', 'sup', 'Livrer', { sub: costH([6, 6, 0]), cd: cdv('sup'), off: !t || C.lack(s.R, [6, 6, 0]) }) + B('mot', 'mot', 'Motiver', { cd: cdv('mot'), on: s.I[5] });
      txt = '<span class="lut"><button data-a="work:1" aria-label="Un lutin de plus au bois">◀</button><i>' + IC.bois + s.I[2] + '</i><i>' + s.I[3] + IC.pierre + '</i><button data-a="work:-1" aria-label="Un lutin de plus à la pierre">▶</button></span>' + (s.r.length > 1 ? '' : '<span class="adv">' + (t ? 'Livrer à : ' + C.TOWERS[t[1]].s : advice(tab)) + '</span>');
    } else {
      cls = 'n5'; h = B('chan', 'chan', 'Charger', { cls: 'main' });
      C.POWERS.forEach(function (P, k) { h += B('pow:' + k, P.id, P.s, { cd: cdv('p' + k), on: S.arm && S.arm.m.k === k }); });
      txt = S.arm ? C.POWERS[S.arm.m.k].t + ' Touche la carte.' : advice(tab);
    }
    S.dom.panel.style.setProperty('--rc', RO.c);
    if (S.pc !== cls + sheet) { S.pc = cls + sheet; S.dom.acts.className = 'bs-acts ' + cls; S.dom.panel.classList.toggle('sheet', sheet); }
    set('acts', h);
    var th = s.r.length > 1 ? s.r.map(function (r) { var n = alert_(r); return '<button class="bs-t' + (r === tab ? ' on' : '') + '" style="--rc:' + C.ROLE[r].c + '" data-a="tab:' + r + '" aria-label="' + C.ROLE[r].n + '">' + IC[r] + (n && r !== tab ? '<em></em>' : '') + '</button>'; }).join('') : '<span class="bs-t on solo" style="--rc:' + RO.c + '">' + IC[tab] + '</span>';
    set('tabs', th + '<div class="bs-ctx"><b>' + RO.n + '</b><span>' + txt + '</span></div>');
    var L = CHIPS[tab], list = S.more ? [0, 1, 2, 3, 4, 5, 6, 7].filter(function (k) { return L.slice(0, 3).indexOf(k) < 0; }).slice(0, 5) : L.slice(0, 3);
    set('reqs', sheet ? '' : list.map(function (k) { return '<button class="bs-q" data-a="req:' + k + '">' + C.REQS[k].s + '</button>'; }).join('') + '<button class="bs-q more" data-a="more" aria-label="Autres messages">' + (S.more ? '✕' : IC.bulle) + '</button>');
    S.dom.reqs.classList.toggle('many', S.more); void M;
  }
  function nodeOk(k) { var M = C.map(S.snap.m); return S.snap.N.some(function (n, i) { return n >= 1 && M.nodes[i].k === k; }); }
  function towerTxt(t) {
    var T = C.TOWERS[t[1]], f = t[5]; if (t[7] < 100) return T.n + ' : chantier ' + t[7] + ' %';
    return T.n + ' <i class="lv">' + '★★★'.slice(0, t[2]) + '</i>' + (f & 2 ? ' En panne !' : f & 1 ? ' Coincée !' : f & 8 ? ' Trop chaude' : t[4] < 100 ? ' ' + t[4] + ' %' : t[2] === 3 ? ' ' + T.sp[t[3] - 1][0] : f & 128 ? ' Les pieds dans l’eau' : ' Réglage ' + t[6] + ' %');
  }
  function advice(r) { var g = C.suggest(S.snap, r), t = g.s !== undefined && g.s < 40 ? tower(g.s) : null, w = WHY[g.why] || ''; return t && r === 'inge' ? C.TOWERS[t[1]].s + ' : ' + w : w; }
  function alert_(r) {   // pastille sur un autre de mes rôles qui a besoin de moi
    var s = S.snap; if ((s.Q || []).some(function (q) { return C.REQS[q[2]].role === r && s.i[q[1]] !== S.ctx.me; })) return true;
    if (r === 'inge') return s.S.some(function (t) { return t[5] & 3; }); if (r === 'batir') return s.S.some(function (t) { return t[7] < 100; }) || (s.S.length < 13 && s.R[0] >= 40 && s.R[1] >= 40);
    if (r === 'gest') return s.L.length > 3; if (r === 'def') return s.E.length > 8 && s.am > 5; if (r === 'spec') return s.E.length > 6 && s.c[7] === 0; return false;
  }

  /* ---- chaque snapshot ---- */
  function who(s, i, z) { return S.ctx.avatar(s.i[i], z || 26); }
  function name(s, i) { var p = S.ctx.player(s.i[i]); return p ? p.name : '?'; }
  function render(s, ctx) {
    if (!S) return; var prev = S.snap; S.ctx = ctx; S.snap = s;
    S.V.sync(s, ctx);
    if (s.ph === 'roles') { roles(s); hudRows(s); return; }
    if (s.ph === 'show') { show(s); }
    else if (s.ph === 'fin' || s.ph === 'end') end(s);
    else if (S.html.over) { set('over', ''); S.dom.over.className = 'bs-over'; }
    if (S.sel >= 0 && S.sel < 40 && S.sheet && !tower(S.sel)) S.sheet = null;
    if (S.sel >= 0 && S.tab === 'batir' && prev && prev.S) { var was = prev.S.some(function (t) { return t[0] === S.sel; }), is = S.sel < 40 ? !!tower(S.sel) : true; if (was && !is) S.info = -1; }
    if (S.arm && s.c) { var ck = S.arm.t === 'pow' ? 'p' + S.arm.m.k : S.arm.t; if (!ready(ck)) S.arm = null; }
    res(s); hudRows(s); panel(); floats(s); vote(s); crate(s); bubbles(s);
    (s.ev || []).forEach(function (e) { if (e[0] > S.ev) { S.ev = e[0]; if (prev || S.ctx.T0) S.V.event(e); events(e, s); } });
    if (s.er && s.er[0] > S.er) { if (S.er || prev) { var c = s.er[1]; note(C.ERR[c] || 'Impossible', true); if (c === 'bois' || c === 'pierre' || c === 'eclats') { S.dom.res.classList.remove('k-bois', 'k-pierre', 'k-eclats'); void S.dom.res.offsetWidth; S.dom.res.classList.add('k-' + c); } } S.er = s.er[0]; }
  }
  function res(s) {
    var r = function (n) { return n ? '<small>+' + (n / 10).toFixed(1).replace('.', ',') + '/s</small>' : ''; };
    set('res', '<span class="bois">' + IC.bois + '<b>' + s.R[0] + '</b>' + r(s.I[0]) + '</span><span class="pierre">' + IC.pierre + '<b>' + s.R[1] + '</b>' + r(s.I[1]) + '</span><span class="eclats">' + IC.eclats + '<b>' + s.R[2] + '</b></span>');
  }
  function clock(n) { return Math.floor(n / 60) + ':' + ('0' + n % 60).slice(-2); }
  function hudRows(s) {
    if (!s.E) { set('row1', ''); set('row2', ''); return; }
    var f = s.hp / s.mh, wv = s.ph === 'prep' ? s.nx && s.nx.w || s.w + 1 : s.w;
    set('row1', '<div class="bs-hp' + (f < 0.35 ? ' low' : f < 0.7 ? ' mid' : '') + '">' + IC.patch + '<div><s style="width:' + Math.round(f * 100) + '%"></s><b>' + s.hp + '</b></div></div><div class="bs-wv">Vague <b>' + Math.max(1, Math.min(9, wv)) + '</b>/9</div>' + (s.ph === 'wave' ? '<div class="bs-n">' + face(0) + (s.E.length + (s.q || 0)) + '</div>' : s.ph === 'prep' ? '<div class="bs-n t">' + clock(s.lf) + '</div>' : ''));
    var h = '', b = s.E.filter(function (e) { return C.MOBS[e[1]].boss; })[0];
    if (b) h = '<div class="bs-boss">' + face(b[1]) + '<div><b>' + C.MOBS[b[1]].n + '</b><u><s style="width:' + b[4] + '%"></s></u><small>' + (b[5] & 512 && b[1] === 12 ? 'Sa bouche est ouverte : tirez dedans !' : C.MOBS[b[1]].t) + '</small></div></div>';
    else if (s.ph === 'prep' && s.nx) {
      var me = s.i.indexOf(S.ctx.me), n = 0, all = 0; s.P.forEach(function (p) { if (p && !p[2]) { all++; if (p[3]) n++; } });
      h = '<div class="bs-nx"><div class="l">' + (s.nx[1] >= 0 ? '<span class="boss">' + face(s.nx[1]) + '<b>Boss !</b></span>' : '') + s.nx[0].map(function (g) { return '<span>' + face(g[0]) + '<b>×' + g[1] + '</b></span>'; }).join('') + (s.nx[2] < 2 && C.map(s.m).np > 1 ? '<span class="sd"><b>' + (C.map(s.m).ent[s.nx[2]][0] < 0 ? '← à gauche' : 'à droite →') + '</b></span>' : '') + '</div>' +
        (S.ctx.spectating || !s.P[me] ? '' : '<button class="bs-rdy' + (s.P[me][3] ? ' on' : '') + '" data-a="rdy">' + (s.P[me][3] ? n + '/' + all : 'Prêt !') + '</button>') + '</div>';
    }
    if (s.evt && s.ph !== 'vote') h += '<div class="bs-ev"><b>' + C.EVENTS[s.evt].n + '</b> ' + (s.ph === 'prep' && s.lf > 5 ? C.EVENTS[s.evt].t : '') + '</div>';
    set('row2', h);
  }
  function floats(s) {
    var u = s.U[0], on = s.U.length > 1, me = s.i.indexOf(S.ctx.me), did = on && s.U[2].indexOf(me) >= 0, rd = u >= 100 && s.ph === 'wave' && !on;
    var h = '<div class="bs-l">';
    if (have('spec')) h += '<button class="bs-f mech' + (s.X[0] ? ' wait' : ' rdy') + '" data-a="mech" aria-label="' + C.MECHS[s.m].n + '">' + IC[s.m] + (s.X[0] ? '<em>' + s.X[0] + '</em>' : '<b>' + C.MECHS[s.m].s + '</b>') + '</button>';
    h += '<button class="bs-f ult' + (rd ? ' rdy' : '') + (on ? ' go' + (did ? ' did' : '') : '') + '" data-a="ult" style="--g:' + u + '" aria-label="Grand Boum">' + IC.ult + (on ? '<b>' + (did ? s.U[2].length + '/' + s.P.filter(function (p) { return p && !p[2]; }).length : 'Tape ! ' + s.U[1]) + '</b>' : rd ? '<b>Grand Boum</b>' : '<em>' + u + '</em>') + '</button></div>';
    h += '<div class="bs-r"><button class="bs-f sm' + (S.zoom ? ' on' : '') + '" data-a="zoom" aria-label="Zoom">' + IC.zoom + '</button>' + (S.tab === 'def' || S.tab === 'spec' ? '' : '<button class="bs-f sm" data-a="next" aria-label="Cible suivante">' + IC.next + '</button>') + '</div>';
    set('float', s.ph === 'fin' || s.ph === 'end' || s.ph === 'show' || !s.r.length ? '' : h);
  }
  function crate(s) { set('crate', s.C ? '<button data-a="box"><b>Tapez tous sur le colis !</b><u><s style="width:' + Math.round(100 - 100 * s.C[0] / s.C[1]) + '%"></s></u><small>' + s.C[3] + ' à taper · ' + s.C[2] + ' s</small></button>' : ''); }
  function vote(s) {
    if (s.ph !== 'vote' || !s.V) { if (S.html.vote) { set('vote', ''); S.dom.vote.classList.remove('on'); } return; }
    var V = s.V, me = s.i.indexOf(S.ctx.me), mine = -1; V[1].forEach(function (v) { if (v[0] === me) mine = v[1]; });
    var h = '<h4>' + (V[2] >= 0 ? (V[3] === 1 ? 'Égalité : la girouette a choisi' : V[3] === 2 ? 'Aucun vote : la girouette a choisi' : 'C’est voté !') : 'Votez pour un cadeau d’équipe') + (V[2] < 0 ? '<em>' + s.lf + '</em>' : '') + '</h4><div class="v">' + V[0].map(function (u, i) {
      var U = C.UPS[u]; return '<button data-a="vote:' + i + '" class="' + (mine === i ? 'me ' : '') + (V[2] === i ? 'win' : V[2] >= 0 ? 'lose' : '') + '"><b>' + U.n + '</b><span>' + U.t + '</span><div>' + V[1].filter(function (v) { return v[1] === i; }).map(function (v) { return who(s, v[0], 24); }).join('') + '</div></button>';
    }).join('') + '</div>';
    set('vote', h); S.dom.vote.classList.add('on');
  }
  function bubbles(s) {
    var Q = s.Q || [], h = '', st = '';
    Q.forEach(function (q) {
      var R = C.REQS[q[2]], mine = s.i[q[1]] === S.ctx.me, forMe = !mine && R.role && have(R.role), P = q[3] >= 0 ? S.V.screen(q[3], 1.3) : null;
      var b = '<button class="bs-bb' + (forMe ? ' hot' : '') + (mine ? ' mine' : '') + '" data-a="bul:' + q[0] + '"' + (P ? ' style="left:' + Math.round(Math.max(70, Math.min(S.dom.map.clientWidth - 70, P.x))) + 'px;top:' + Math.round(Math.max(96, P.y)) + 'px"' : '') + '>' + who(s, q[1], 24) + '<b>' + (P ? R.s : R.t) + '</b></button>';
      if (P) h += b; else st += b;
      if (!S.reqSeen[q[0]]) { S.reqSeen[q[0]] = 1; if (!mine) { S.ctx.sfx(forMe ? 'alert' : 'join'); if (forMe) S.ctx.vibrate([30, 40, 30]); } }
    });
    set('bub', h); set('stack', st);
  }

  /* ---- grands écrans : rôles, consigne, fin ---- */
  function roles(s) {
    var me = s.i.indexOf(S.ctx.me), few = s.P.filter(Boolean).length < 5;
    var h = '<div class="bs-card roles"><h3>Qui fait quoi ?<em>' + s.lf + '</em></h3><p>' + (few ? 'Choisis ton rôle préféré. Les autres seront partagés entre vous.' : 'Un rôle chacun, et personne ne reste les bras croisés.') + '</p><div class="g">' + C.ROLES.map(function (r, k) {
      var t = s.P.map(function (p, i) { return p && p[0] & (1 << k) ? i : -1; }).filter(function (i) { return i >= 0; });
      return '<button data-a="role:' + r + '" class="' + (t.indexOf(me) >= 0 ? 'me' : '') + '" style="--rc:' + C.ROLE[r].c + '"><span>' + IC[r] + '</span><div><b>' + C.ROLE[r].n + '</b><small>' + C.ROLE[r].d + '</small></div><i>' + t.map(function (i) { return who(s, i, 28); }).join('') + '</i></button>';
    }).join('') + '</div></div>';
    S.dom.over.className = 'bs-over on'; set('over', h);
  }
  function show(s) {
    var L = s.r.length ? s.r : []; S.dom.over.className = 'bs-over on show';
    set('over', '<div class="bs-card show"><h3>' + (L.length > 1 ? 'Tes rôles' : 'Ton rôle') + '</h3>' + L.map(function (r) { return '<div class="r" style="--rc:' + C.ROLE[r].c + '"><span>' + IC[r] + '</span><div><b>' + C.ROLE[r].n + '</b><small>' + HOWTO[r] + '</small></div></div>'; }).join('') + '<p class="mp">' + C.MAPS[s.m].n + ' · difficulté ' + C.DIFFS[C.DIFF_IDS[s.d]].n.toLowerCase() + '</p></div>');
  }
  function end(s) {
    var F = s.F, st = ''; for (var i = 0; i < 3; i++) st += '<svg viewBox="0 0 48 48" class="' + (i < F[1] ? 'on' : '') + '" style="--d:' + (0.35 + i * 0.35) + 's"><path d="M24 4 L30 17 L44 18.500 L33.500 28 L37 42 L24 34.500 L11 42 L14.500 28 L4 18.500 L18 17Z" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/></svg>';
    S.dom.over.className = 'bs-over on end ' + (F[0] ? 'win' : 'lose');
    set('over', '<div class="bs-card end"><h3>' + (F[0] ? 'Le bastion tient debout !' : 'Le bastion a craqué…') + '</h3><div class="st">' + st + '</div><div class="fa"><span><b>' + Math.max(0, s.hp) + '</b>vie du bastion</span><span><b>' + F[2] + '/3</b>boss</span><span><b>' + F[3] + '</b>monstres</span><span><b>' + F[4] + '</b>combos</span><span><b>' + F[5] + '</b>coups de main</span></div><div class="me">' +
      s.A.map(function (a, k) { return a ? '<div>' + who(s, k, 30) + '<span><b>' + esc(name(s, k)) + '</b><small>' + (a[1] ? C.MEDALS[a[0]][2] + ' · ' + a[1] + ' ' + (a[1] > 1 ? C.MEDALS[a[0]][3] : C.MEDALS[a[0]][3].replace(/s(?= |$)/g, '')) : 'Mascotte du bastion · porte-bonheur') + '</small></span></div>' : ''; }).join('') + '</div></div>');
  }

  /* ---- événements : gros titres et sons ---- */
  function events(e, s) {
    var x = S.ctx, big = function (t, ms, c) { S.hud.big(t.replace(/ ([!?:])/g, '\u00a0$1'), ms, c); }, me = s.i.indexOf(x.me);
    switch (e[1]) {
      case 'rl': x.sfx('go'); break;
      case 'wave': if (e[3] >= 0) { big(C.MOBS[e[3]].n + ' !', 2000, 'small'); x.sfx('alert'); x.vibrate([60, 60, 60]); } else { big('Vague ' + e[2], 1200, 'go'); x.sfx('go'); } break;
      case 'bk': big('Boss vaincu !', 1700, 'small'); x.sfx('fanfare'); x.vibrate([40, 40, 80]); break;
      case 'sur': big('Sursaut ! Le bastion se relève', 2200, 'small'); x.sfx('fanfare'); x.vibrate([80, 40, 80]); break;
      case 'fin': x.sfx(e[2] ? 'fanfare' : 'bad'); x.vibrate(e[2] ? [40, 40, 40, 40, 120] : 200); break;
      case 'ub': if (e[2] > 0) { big('Grand Boum ! ' + e[2] + ' %', 1600, 'small'); x.sfx('whoosh'); x.tone(70, 0.5, 'sawtooth'); x.vibrate(120); } break;
      case 'uo': if (e[2] !== me) { note('Grand Boum : tapez tous !'); x.sfx('alert'); x.vibrate([50, 50, 50]); } break;
      case 'vo': x.sfx('turn'); x.vibrate(30); break;
      case 'vr': x.sfx('win'); break;
      case 'ev': x.sfx('ding'); break;
      case 'co': note(e[2] ? 'Colis ouvert : +' + e[3] + ' bois et pierre !' : 'Le colis est reparti…'); x.sfx(e[2] ? 'win' : 'bad'); break;
      case 'mc': if (e[2] === me) { note('Demande exaucée. Merci !'); x.sfx('ding'); } else x.tone(880, 0.08); break;
      case 'bi': case 'bs': x.tone(90, 0.14, 'sawtooth'); x.vibrate(35); break;
      case 'vol': note('Un Chapardeur a volé des réserves !'); x.sfx('bad'); break;
      case 'jam': if (have('inge')) { x.sfx('error'); note('Une tour est coincée !'); } break;
      case 'cb': x.tone(990, 0.07); x.tone(1320, 0.09); break;
      case 'bm': x.tone(110, 0.12, 'sawtooth'); break;
      case 'up': x.tone(660, 0.08); x.tone(880, 0.1); break;
      case 'ok': x.tone(780, 0.1); break;
      case 'pw': case 'mh': x.sfx('whoosh'); break;
      case 'he': if (e[2] === me) { note('En renfort : tu es aussi ' + C.ROLE[C.ROLES[e[3]]].n); x.sfx('join'); x.vibrate([30, 40, 30]); } break;
      case 'ge': if (have('def')) note('Bouche ouverte : tire dedans !'); break;
      case 'ps': note(s.m === 'ile' ? (e[2] ? 'La marée monte : tours du bord ralenties' : 'La marée redescend') : (e[2] ? 'La tortue nage : ils peinent à grimper' : 'La tortue se repose')); break;
      case 'fo': x.tone(60, 0.18, 'sawtooth'); break;
    }
  }

  /* =============================== déclaration =============================== */
  var CH = [['random', 'Au hasard']].concat(C.MAP_IDS.map(function (k) { return [k, C.MAPS[k].n]; }));
  Core.registerGame({
    id: 'bastion', n: 'Bastion de Poche', coop: true, min: 2, max: 8, orient: 'any', botLevels: true,
    desc: 'Un bastion, neuf vagues de monstres, trois boss. Chacun son rôle, et on se parle !',
    how: 'Touche la carte pour choisir un endroit · les boutons du bas pour agir · garde le doigt appuyé pour répéter',
    icon: '<svg viewBox="0 0 64 64"><path d="M10 56 V26 H16 V20 H24 V26 H40 V20 H48 V26 H54 V56Z" fill="#FFE9C9" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M22 20 L32 6 L42 20Z" fill="#F26B5E" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><path d="M26 56 V44 Q32 36 38 44 V56Z" fill="#A0683E" stroke="#1E1A3A" stroke-width="3" stroke-linejoin="round"/><circle cx="25" cy="33" r="3" fill="#1E1A3A"/><circle cx="39" cy="33" r="3" fill="#1E1A3A"/></svg>',
    options: [{ id: 'carte', n: 'Carte', choices: CH }, { id: 'diff', n: 'Difficulté', choices: [['normal', 'Normale'], ['facile', 'Facile'], ['difficile', 'Difficile']] }],
    steps: [{ ico: IC.batir, t: 'Chacun prend un rôle utile' }, { ico: IC.carotte, t: 'Bâtis, répare, vise, récolte' }, { ico: IC.bulle, t: 'Demande de l’aide d’un geste' }, { ico: IC.patch, t: 'Tenez neuf vagues et trois boss' }],
    hostInit: C.init, hostInput: C.input, hostTick: C.tick, hostLeave: C.leave, hostConn: C.conn, snapshot: C.snapshot, bot: C.bot,
    mount: mount, render: render, unmount: unmount
  });
})(typeof window !== 'undefined' ? window : globalThis);
