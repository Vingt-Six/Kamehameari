import { toHiragana } from "wanakana";
import { lireContenu } from "./compte";

export interface Ligne { qui: string | null; ja: string; en: string; fr: string; lecture?: string }
export interface Forme { ja: string; reponses_kana: string[]; en: string; fr: string }
export interface Mot {
  id: string;
  numero: number;
  section: number;
  chapitre: number;
  ja: string;
  reponses_kana: string[];
  kanji: string | null;
  type: string;
  en: string[];
  fr: string[];
  precision_fr: string | null;
  exemples: Ligne[][];
  note: { en: string; fr: string } | null;
  verbe: { groupe: number; masu: string; te: string } | null;
  ne_pas_opposer: string[];
  variantes?: Forme[];
}
export interface Section { numero: number; ja: string; fr: string; de: number; a: number }
export interface Chapitre { chapitre: number; ja: string; fr: string; sections: Section[]; mots: Mot[] }
export interface Vocab { chapitres: Chapitre[]; mots: Mot[]; parId: Map<string, Mot> }

export function assembler(bruts: any[]): Vocab {
  // « ~ » se lit mal en français : on affiche « … »
  const pts = (s: string) => s.replace(/~/g, "…");
  const chapitres: Chapitre[] = bruts.map((c) => ({
    ...c,
    sections: c.sections.map((s: Section) => ({ ...s, fr: pts(s.fr) })),
    mots: c.mots.map((m: any) => ({
      ...m,
      chapitre: c.chapitre,
      fr: m.fr.map(pts),
      precision_fr: m.precision_fr && pts(m.precision_fr),
    })),
  }));
  const mots = chapitres.flatMap((c) => c.mots);
  return { chapitres, mots, parId: new Map(mots.map((m) => [m.id, m])) };
}

/**
 * Le contenu vient d'un livre du commerce : il est lu à l'exécution, depuis le dossier local
 * `contenu/` ou l'espace privé du compte, et n'est jamais copié dans le site compilé.
 */
export async function charger(): Promise<Vocab | null> {
  try {
    const bruts = await Promise.all(
      Array.from({ length: 10 }, async (_, i) =>
        JSON.parse(await (await lireContenu(`chapitre-${String(i + 1).padStart(2, "0")}.json`)).text())),
    );
    return assembler(bruts);
  } catch {
    return null;
  }
}

export const traduction = (m: Mot) => m.fr.join(" / ");
export const aKanji = (s: string) => /[一-龯々]/.test(s);
export const sansTrou = (s: string) => s.replace(/[{}]/g, "");
export const trou = (s: string) => /\{(.+?)\}/.exec(s)?.[1] ?? "";

/** Lignes de l'exemple `i` et contenu de son trou. */
export const trouDe = (ex: Ligne[]) => trou(ex.find((l) => l.ja.includes("{"))?.ja ?? "");

const VOYELLES: [string, string][] = [
  ["あ", "あかさたなはまやらわがざだばぱぁゃ"],
  ["い", "いきしちにひみりぎじぢびぴぃ"],
  ["う", "うくすつぬふむゆるぐずづぶぷぅゅ"],
  ["え", "えけせてねへめれげぜでべぺぇ"],
  ["お", "おこそとのほもよろをごぞどぼぽぉょ"],
];

/** Ramène une réponse à une forme comparable : hiragana, sans espace ni ponctuation, ー développé. */
export function normaliser(s: string): string {
  const h = s
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s。、.,?!~〜～…・／/［］[\]〈〉()（）]/g, "");
  return [...h].reduce(
    (r, c) => r + (c === "ー" || c === "-" ? (VOYELLES.find(([, l]) => l.includes(r.slice(-1)))?.[0] ?? c) : c),
    "",
  );
}

export const enKana = (saisie: string) => toHiragana(saisie.trim().toLowerCase(), { passRomaji: false });

export function motJuste(m: Mot, saisie: string): boolean {
  if (!saisie.trim()) return false;
  const essais = [normaliser(enKana(saisie)), normaliser(saisie)];
  const attendus = [...m.reponses_kana, m.ja, m.kanji ?? m.ja].map(normaliser);
  // こんにちは se prononce « konnichiwa »
  for (const k of m.reponses_kana) if (k.endsWith("は") && k.length > 3) attendus.push(normaliser(k.slice(0, -1) + "わ"));
  return essais.some((e) => attendus.includes(e));
}
