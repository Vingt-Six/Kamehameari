import donnees from "./signes.json";

export interface ExempleSigne { ja: string; ro: string; fr: string; son?: string }
export interface QuestionSigne {
  q?: string;
  ja?: string;
  /** Mot à écouter : on demande alors lequel on entend. */
  son?: string;
  /** La première est la bonne ; l'écran les mélange. */
  options: string[];
}
export interface Lecon {
  id: string;
  signe: string;
  nom: string;
  resume: string;
  texte: string[];
  taper?: string;
  exemples: ExempleSigne[];
  paires: ExempleSigne[][];
  questions: QuestionSigne[];
}
export const LECONS = donnees.lecons as Lecon[];

const REPERES: [RegExp, string][] = [
  [/[～]/, "vague"],
  [/[ー]/, "tiret"],
  [/[っッ]/, "petit-tsu"],
  [/[ァィゥェォ]/, "petites-voyelles"],
  [/[ゃゅょャュョ]/, "petits-ya"],
  [/[［〈／々]/, "ponctuation"],
];
/** Leçons utiles pour lire ce mot. */
export const signesDans = (ja: string): Lecon[] =>
  REPERES.filter(([r]) => r.test(ja)).map(([, id]) => LECONS.find((l) => l.id === id)!);
