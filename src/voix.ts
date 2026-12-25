import { lireContenu, supabase } from "./compte";
import { enKatakana } from "./kana";

export type NomVoix = "sora" | "akashi";
export const VOIX: { v: NomVoix; nom: string; credit: string }[] = [
  { v: "sora", nom: "Femme", credit: "VOICEVOX:九州そら" },
  { v: "akashi", nom: "Homme", credit: "VOICEVOX:雀松朱司" },
];

let choisie: NomVoix = "sora";
export const choisirVoix = (v: NomVoix) => {
  choisie = v;
};

/** Un son : fichier enregistré, et texte pour la voix de l'appareil si le fichier manque. */
export interface Son { fichier: string; texte: string }

// un seul lecteur : les téléphones n'autorisent le son automatique que sur un lecteur déjà lancé par un geste
let lecteur: HTMLAudioElement | null = null;
let finir: (() => void) | null = null;
let prive = "";

function synthese(texte: string, fini: () => void) {
  const s = window.speechSynthesis;
  const v = s?.getVoices().find((x) => x.lang.toLowerCase().startsWith("ja"));
  if (!v) return fini();
  const u = new SpeechSynthesisUtterance(texte.replace(/[～［］〈〉{}]/g, ""));
  u.lang = "ja-JP";
  u.voice = v;
  u.rate = 0.9;
  u.onend = u.onerror = fini;
  s.cancel();
  s.speak(u);
}

export function taire() {
  lecteur?.pause();
  window.speechSynthesis?.cancel();
  finir?.();
  finir = null;
}

/** Joue le son ; la promesse se termine à la fin de la lecture. */
export function dire(son: Son): Promise<void> {
  taire();
  return new Promise((ok) => {
    let fait = false;
    const fini = () => {
      if (!fait) ok();
      fait = true;
    };
    finir = fini;
    const a = (lecteur ??= new Audio());
    a.onended = fini;
    a.onerror = () => !fait && synthese(son.texte, fini);
    const chemin = `${son.fichier.replace("{v}", choisie)}.m4a`;
    const lancer = (src: string) => {
      a.src = src;
      // lecture interdite sans geste, ou interrompue par le son suivant
      a.play().catch((e) => e?.name !== "NotSupportedError" && fini());
    };
    if (!supabase || !chemin.startsWith("contenu/")) return lancer(import.meta.env.BASE_URL + chemin);
    lireContenu(chemin.slice("contenu/".length)).then(
      (b) => {
        if (finir !== fini) return; // un autre son a été demandé entre-temps
        if (prive) URL.revokeObjectURL(prive);
        lancer((prive = URL.createObjectURL(b)));
      },
      () => finir === fini && synthese(son.texte, fini),
    );
  });
}

const hexa = (s: string) =>
  "s-" + [...s].filter((c) => !/\s/.test(c)).map((c) => c.codePointAt(0)!.toString(16).padStart(4, "0")).join("");

/** Mots des leçons et kana : fichiers publics, sans contenu du livre. */
export const sonSigne = (ja: string): Son => ({ fichier: `voix/{v}/${hexa(ja)}`, texte: ja });
const enHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const sonKana = (car: string): Son => ({ ...sonSigne(enHiragana(car)), texte: enKatakana(car) });
/** Mots du livre : dossier local, jamais publié. */
export const sonMot = (m: { id: string; reponses_kana: string[] }): Son => ({
  fichier: `contenu/audio/{v}/${m.id.replace("#", "-v")}`,
  texte: m.reponses_kana[0],
});
export const sonExemple = (id: string, i: number, lignes: { ja: string }[]): Son => ({
  fichier: `contenu/audio/{v}/${id}-e${i}`,
  texte: lignes.map((l) => l.ja).join(" "),
});
