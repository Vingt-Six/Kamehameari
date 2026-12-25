export type Groupe = "gojuon" | "dakuon" | "handakuon" | "yoon";
export type Ecriture = "hiragana" | "katakana";

export interface Kana {
  car: string;
  /** Lecture affichée (Hepburn). */
  romaji: string;
  /** Toutes les lectures acceptées au clavier, la lecture affichée comprise. */
  acceptes: string[];
  groupe: Groupe;
  ecriture: Ecriture;
}

export const GROUPES: { id: Groupe; nom: string; detail: string; exemple: string }[] = [
  { id: "gojuon", nom: "Gojūon", detail: "あ か さ た な…", exemple: "あ" },
  { id: "dakuon", nom: "Dakuon", detail: "が ざ だ ば", exemple: "が" },
  { id: "handakuon", nom: "Handakuon", detail: "ぱ ぴ ぷ ぺ ぽ", exemple: "ぱ" },
  { id: "yoon", nom: "Yōon", detail: "きゃ しゅ ちょ", exemple: "きゃ" },
];

// « kana romaji[/autre saisie acceptée] »
const TABLE: Record<Groupe, string> = {
  gojuon: `あ a い i う u え e お o か ka き ki く ku け ke こ ko
    さ sa し shi/si す su せ se そ so た ta ち chi/ti つ tsu/tu て te と to
    な na に ni ぬ nu ね ne の no は ha ひ hi ふ fu/hu へ he ほ ho
    ま ma み mi む mu め me も mo や ya ゆ yu よ yo
    ら ra り ri る ru れ re ろ ro わ wa を wo/o ん n/nn`,
  dakuon: `が ga ぎ gi ぐ gu げ ge ご go ざ za じ ji/zi ず zu ぜ ze ぞ zo
    だ da ぢ ji/di づ zu/du/dzu で de ど do ば ba び bi ぶ bu べ be ぼ bo`,
  handakuon: `ぱ pa ぴ pi ぷ pu ぺ pe ぽ po`,
  yoon: `きゃ kya きゅ kyu きょ kyo しゃ sha/sya しゅ shu/syu しょ sho/syo
    ちゃ cha/tya/cya ちゅ chu/tyu/cyu ちょ cho/tyo/cyo にゃ nya にゅ nyu にょ nyo
    ひゃ hya ひゅ hyu ひょ hyo みゃ mya みゅ myu みょ myo りゃ rya りゅ ryu りょ ryo
    ぎゃ gya ぎゅ gyu ぎょ gyo じゃ ja/jya/zya じゅ ju/jyu/zyu じょ jo/jyo/zyo
    びゃ bya びゅ byu びょ byo ぴゃ pya ぴゅ pyu ぴょ pyo`,
};

export const enKatakana = (s: string) =>
  s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

export const KANA: Kana[] = (["hiragana", "katakana"] as Ecriture[]).flatMap((ecriture) =>
  GROUPES.flatMap(({ id }) => {
    const mots = TABLE[id].trim().split(/\s+/);
    const liste: Kana[] = [];
    for (let i = 0; i < mots.length; i += 2) {
      const acceptes = mots[i + 1].split("/");
      const car = ecriture === "katakana" ? enKatakana(mots[i]) : mots[i];
      liste.push({ car, romaji: acceptes[0], acceptes, groupe: id, ecriture });
    }
    return liste;
  }),
);
