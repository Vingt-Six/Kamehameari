import { KANA, type Ecriture, type Groupe, type Kana } from "./kana";

export type Sens = "kana-romaji" | "romaji-kana";
export type Difficulte = "facile" | "difficile";

export interface Reglages {
  ecritures: Ecriture[];
  groupes: Groupe[];
  sens: Sens;
  difficulte: Difficulte;
  /** 0 = sans fin */
  longueur: number;
}

export const REGLAGES_DEFAUT: Reglages = {
  ecritures: ["hiragana"],
  groupes: ["gojuon"],
  sens: "kana-romaji",
  difficulte: "facile",
  longueur: 20,
};

/** Bonnes et mauvaises réponses par kana. */
export type Stats = Record<string, { ok: number; ko: number }>;

export const kanaChoisis = (r: Pick<Reglages, "ecritures" | "groupes">) =>
  KANA.filter((k) => r.ecritures.includes(k.ecriture) && r.groupes.includes(k.groupe));

/** じ/ぢ, ず/づ, お/を… : deux kana qu'une même réponse pourrait désigner. */
export const memeSon = (a: Kana, b: Kana) => a.acceptes.some((x) => b.acceptes.includes(x));

/**
 * Tire le prochain élément : d'abord ceux peu vus dans la partie,
 * et plus souvent ceux qui sont ratés (dans la partie ou avant).
 */
export function tirerCle(
  cles: string[],
  partie: Stats,
  historique: Stats,
  recents: string[],
  hasard: () => number = Math.random,
): string {
  const evites = recents.slice(-Math.min(3, cles.length - 1));
  const candidats = cles.length > 1 ? cles.filter((c) => !evites.includes(c)) : cles;
  const poids = candidats.map((c) => {
    const p = partie[c] ?? { ok: 0, ko: 0 };
    const h = historique[c] ?? { ok: 0, ko: 0 };
    const tauxRate = h.ko / (h.ok + h.ko + 2);
    return ((1 + 3 * tauxRate) * (1 + 4 * p.ko)) / (1 + p.ok + p.ko) ** 2;
  });
  let r = hasard() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidats.length; i++) if ((r -= poids[i]) < 0) return candidats[i];
  return candidats[candidats.length - 1];
}

export function tirer(
  pool: Kana[],
  partie: Stats,
  historique: Stats,
  recents: string[],
  hasard: () => number = Math.random,
): Kana {
  const cle = tirerCle(pool.map((k) => k.car), partie, historique, recents, hasard);
  return pool.find((k) => k.car === cle)!;
}

export function melanger<T>(liste: T[], hasard: () => number = Math.random): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Quatre choix de même écriture et de même groupe, avec une seule bonne réponse possible. */
export function choix(cible: Kana, hasard: () => number = Math.random): Kana[] {
  const retenus = [cible];
  const voisins = KANA.filter((k) => k.ecriture === cible.ecriture && k.groupe === cible.groupe);
  for (const k of melanger(voisins, hasard)) {
    if (retenus.length === 4) break;
    if (!retenus.some((r) => memeSon(r, k))) retenus.push(k);
  }
  return melanger(retenus, hasard);
}

/** Vérifie une réponse tapée. */
export function estJuste(cible: Kana, sens: Sens, reponse: string): boolean {
  const r = reponse.normalize("NFKC").replace(/\s/g, "").toLowerCase();
  if (sens === "kana-romaji") return cible.acceptes.includes(r);
  // « ji » peut s'écrire じ ou ぢ : les deux sont justes, dans l'écriture demandée
  return KANA.some((k) => k.car === r && k.ecriture === cible.ecriture && k.romaji === cible.romaji);
}

const PETITS: Record<string, string> = {
  や: "ゃ", ゆ: "ゅ", よ: "ょ", ヤ: "ャ", ユ: "ュ", ヨ: "ョ",
  ゃ: "や", ゅ: "ゆ", ょ: "よ", ャ: "ヤ", ュ: "ユ", ョ: "ヨ",
};

/** Touches ゛ ゜ et « petit » du clavier : modifient le dernier kana, ou l'annulent. */
export function modifier(texte: string, touche: "゛" | "゜" | "petit"): string {
  const dernier = texte.slice(-1);
  if (!dernier) return texte;
  const debut = texte.slice(0, -1);
  if (touche === "petit") return debut + (PETITS[dernier] ?? dernier);
  const marque = touche === "゛" ? "\u3099" : "\u309a";
  const [base, actuelle] = dernier.normalize("NFD");
  if (actuelle === marque) return debut + base;
  const compose = (base + marque).normalize("NFC");
  return debut + (compose.length === 1 ? compose : dernier);
}
