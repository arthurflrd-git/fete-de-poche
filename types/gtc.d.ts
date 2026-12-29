/* Grand Thune City — forme des données, pour la vérification automatique (docs/TECHNIQUE.md). Jamais chargé par le jeu.
 * Une propriété absente d'ici est signalée comme une faute de frappe : ajouter ici tout nouveau champ d'une partie. */

/* ================= lieux et régions ================= */
interface Point { x: number; y: number }
interface Lieu { id: string; type: string; name: string; b?: number[]; s?: number; d?: string; door?: Point; center?: Point; ailleurs?: string; [autre: string]: any }
interface Quartier { n: string; i: number; ground: string; mini: string; genre?: string; gout?: { [produit: string]: number }; [autre: string]: any }
interface Flux { proche: number; charge: number; libere: number }
/** Fiche d'une région : voir regions.js et docs/REGIONS.md. */
interface FicheRegion {
  id: string; n: string; NB: number; W?: number;
  quartiers: { [id: string]: Quartier }; ordre: string[]; lieux?: Lieu[];
  quartier(bx: number, by: number): string; bassin?(bx: number, by: number): boolean; construire(f: FicheRegion): any;
  epoque?: { an: number; style: string };
  /** Facultatif : position réelle d'un décor du plan. */
  place?(o: any): any;
  /** Facultatif : objets solides, ponts praticables et axe de la route, lus par la simulation (grand monde). */
  solides?(plan: any, ajouter: (o: any) => void): void; solidesProches?(plan: any, x: number, y: number, grille: any): void;
  pont?(mobile: any, demi: number, avant: number): void; axe?(x: number, y: number): { tx: number; ty: number; lat: number } | null;
  /** Facultatif : faux là où la grille n'a pas de carrefour (en mer). */
  carrefour?(i: number, j: number): boolean;
  /** Facultatif, grand monde (regions/atlas.js) : une région qui couvre plusieurs villes, avec sa propre route et sa propre circulation. */
  monde?: boolean; etapes?: number; etiquettes?: [string, number, number][];
  route?(fx: number, fy: number, tx: number, ty: number): any; peupler?(st: any, neuf: boolean): void; conduire?(st: any, c: any, dt: number): void; murs?(st: any, c: any): number;
  /** Facultatif : circulation propre à la région (types de véhicules, teintes) et ambiance (étalonnage 0-1, ciel : lignes au format de la table CLES de 3d/ciel.js). */
  vehicules?: string[]; couleurs?: string[]; ambiance?: { etalonnage?: number; ciel?: (string | number)[][] }; horizon?: boolean;
  systemes?: { [nom: string]: boolean }; parties3d?: string[]; etiquettes?: [string, number, number][]; flux?: Flux; etapes?: number;
}
interface BoutDeLien { region: string; x: number; y: number; a?: number }
type TypeDeLien = 'autoroute' | 'tunnel' | 'train' | 'ferry';
interface Lien { id: string; type: TypeDeLien; n?: string; a: BoutDeLien; b: BoutDeLien }
interface GenreDeLien { n: string; vehicule: boolean; seul: boolean; dit: string }
/** Un lien vu depuis une région : ici = accès, vers = arrivée. */
interface LienVu { id: string; type: TypeDeLien; t: GenreDeLien; n: string; ici: BoutDeLien; vers: BoutDeLien; dest: FicheRegion }

/* ================= partie (sauvegarde beton.save.v1) ================= */
type Arme = 'poings' | 'batte' | 'pistolet' | 'smg' | 'confettis' | 'ventouses';
interface Munitions { pistolet?: number; smg?: number; confettis?: number; ventouses?: number }
interface VoitureGardee { type: string; col?: string; hp?: number; cm?: any; look?: any; h?: number }
interface Joueur {
  x: number; y: number; a: number; hp: number; armor: number; weapon: string; ammo: Munitions; car: VoitureGardee | any;
  /** Volatil : remis à zéro au chargement. */
  para?: any; moving?: number; roule?: number; ra?: number; nauf?: number; grace?: number; radT?: number; aile?: number;
}
interface Argent { propre: number; sale: number }
interface Reponse { ok: boolean; why?: string; [autre: string]: any }
interface Propriete { grid?: any; heat: number; [autre: string]: any }
interface Marche { d: { [quartier: string]: any }; ev: any; [autre: string]: any }
interface Repere extends Point { label?: string; keep?: boolean; [autre: string]: any }
interface Contrats { offers: any[]; active: any; done: number; refresh: number }
interface Histoire { done: string[]; active: MissionEnCours | null; flags: { [nom: string]: any }; preps: { [id: string]: any }; [autre: string]: any }
interface JoueurCoop { id: string; name: string; col: string; online: boolean; joined: number; s: Tranche; live: any; isNew?: boolean; input?: Commandes; claim?: any; seen?: number }
interface Coop { host: string; players: { [id: string]: JoueurCoop }; cur: string | null; heat: string | null }
/** Ce qui appartient à chaque joueur en coop (le reste de la partie est commun). */
interface Tranche { player: Joueur; xp: number; xpFrac: number; level: number; sp: number; waypoint: Repere | null; missions: Contrats; job: any; garde?: any }
interface Partie extends Tranche {
  v: number; seed: number; rng: number; t: number; clock: number; day: number;
  money: Argent; research: { done: string[]; cur: any }; props: { [lieu: string]: Propriete }; market: Marche;
  wanted: { lvl: number; unseen: number; lx: number; ly: number; [autre: string]: any };
  raid: any; raidCd: number; tuto: { step: number; done: boolean; t: number };
  stats: { sold: number; earned: number; laundered: number; crimes: number; busted: number; ko: number; missions: number; play: number; made: number; [autre: string]: number };
  settings: { sound: boolean; shake: boolean }; savedAt: number;
  region: string; regions?: { [region: string]: any }; regionPerdue?: string;
  story: Histoire; side: any; garage: { cars: any[] }; staff: any; decor: { items: any[]; prestige: number }; bourse: any; turf: any; weather: { k: string; t: number; nx: number; [autre: string]: any };
  vie: any; large: any; coop?: Coop;
  /** Rue en cours : jamais enregistrée. */
  rt: Rue;
}
interface Evenement { type: string; data: any }
interface Rue {
  events: Evenement[]; peds: any[]; cars: any[]; bullets: any[]; nextId: number; inside: string | null; playerCar: any;
  bgAcc: number; spawnT: number; flowT: number; flow: any; gps: any; gpsT: number; saleAcc: number; cam: any; hurtT: number; attackCd: number; ff: any;
  /** Police et descentes. */
  heli?: any; arrest?: any; gangHunt?: any;
  /** Usines, employés, ventes. */
  insides?: string[]; payAcc?: number; livT?: number; lastSale?: any;
  /** Missions, quartiers, rencontres, succès. */
  storyBK?: any; turfBK?: any; echec?: any; renc?: any; sucT?: number; ileNeuve?: boolean; rue?: any;
  /** Coop. */
  guest?: any; myCol?: string; personal?: any; anchors?: Point[];
}
interface Commandes { mx?: number; my?: number; run?: boolean; enter?: boolean; attack?: boolean; attackPressed?: boolean; weapon?: string | null; esquive?: boolean; [autre: string]: any }
/** pb : '' (tout va bien), 'plein', 'bloque' ou 'contenu' ; ok : heure de la dernière écriture réussie (0 : aucune). */
interface EtatSauvegarde { pb: string; cle: string; ok: number }
interface Stockage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

/* ================= missions ================= */
interface Endroit { place?: string; dock?: string; pk?: string; node?: number[]; x?: number; y?: number; [autre: string]: any }
interface Etape { k: string; label?: string; at?: Endroit | string; to?: Endroit | string; [reglage: string]: any }
interface Mission {
  id: string; act: number; n: string; who: string; at: Endroit; lvl: number; req: string[]; xp: number; reward?: number; region?: string;
  prep?: any; heist?: string; unlock?: string; intro?: string[][]; outro?: string[][]; steps?: Etape[]; approaches?: { [choix: string]: { n: string; d: string; reward: number; steps: Etape[] } };
  effet?(st: Partie): void; [autre: string]: any;
}
interface MissionEnCours { id: string; i: number; t: number; app?: string | null; tgt?: any; [autre: string]: any }
interface Activite { id: string; k: string; n: string; d: string; start: Endroit; lvl: number; [autre: string]: any }

/* ================= coop ================= */
interface Transport { send(cle: string, m: any): void; broadcast(m: any): void; close(cle: string): void; destroy(): void; code?: string }
interface EcouteHote { onReady(code: string): void; onConnect(cle: string): void; onMessage(cle: string, m: any): void; onClose(cle: string): void; onError(texte: string): void }
interface EcouteInvite { onOpen(): void; onMessage(m: any): void; onClose(): void; onError(texte: string): void }
interface Fiche { v?: number; id: string; name: string; level: number; xp: number; xpFrac: number; sp: number; games?: number; garde?: any }

interface Window { Peer: any; QRCode: any }

/** Prototype de développement demandé par l'adresse (?proto=…), sinon null : voir prototype.js. */
declare var GTCProto: { region: string; heure: number; graine?: number; entree: ((st: Partie) => void) | null } | null;
