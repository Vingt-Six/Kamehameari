import { useEffect, useState, type CSSProperties } from "react";
import { Volets } from "./Dessins";
import { enKatakana, KANA, type Groupe, type Kana } from "./kana";
import { Choix } from "./ReglagesKana";
import { dire, sonKana, taire } from "./voix";

type Vue = "hiragana" | "katakana" | "deux";

const TABLEAUX: { id: Groupe; titre: string; aide: string; colonnes: string }[] = [
  { id: "gojuon", titre: "Les kana de base", aide: "Gojūon. を s'écrit wo mais se prononce o.", colonnes: "aiueo" },
  { id: "dakuon", titre: "Avec deux traits ゛", aide: "Dakuon. Le son devient plus dur : か ka, が ga.", colonnes: "aiueo" },
  { id: "handakuon", titre: "Avec un rond ゜", aide: "Handakuon. Seulement la ligne de は : ha devient pa.", colonnes: "aiueo" },
  { id: "yoon", titre: "Avec un petit ゃ ゅ ょ", aide: "Yōon. Deux signes, une seule syllabe : き + ゃ, kya.", colonnes: "auo" },
];
const HIRAGANA = KANA.filter((k) => k.ecriture === "hiragana");

/** La voyelle donne la colonne, ce qui laisse les cases vides du tableau japonais. ん a sa propre ligne. */
const colonne = (k: Kana, colonnes: string) => Math.max(0, colonnes.indexOf(k.romaji.slice(-1))) + 1;

export function TableauKana() {
  const [vue, setVue] = useState<Vue>("hiragana");
  const [choisi, setChoisi] = useState<Kana | null>(null);
  useEffect(() => taire, []);

  const ecrit = (s: string) => (vue === "katakana" ? enKatakana(s) : s);
  return (
    <Volets
      theme="kana" enseigne={choisi ? ecrit(choisi.car) : ecrit("かな")} titre="Tableau des kana"
      aide={
        <span aria-live="polite">
          {choisi
            ? <><b>{choisi.romaji}</b> : <span lang="ja">{choisi.car}</span> en hiragana, <span lang="ja">{enKatakana(choisi.car)}</span> en katakana</>
            : "Touche un kana pour l'écouter."}
        </span>
      }
      actions={<p className="boutons"><a className="principal" href="#/kana">S'entraîner aux kana</a></p>}
    >
      <div className="tableau-choix">
        <Choix
          titre="Écriture" nom="vue" valeur={vue} onChange={setVue}
          options={[{ v: "hiragana", nom: "Hiragana" }, { v: "katakana", nom: "Katakana" }, { v: "deux", nom: "Les deux" }]}
        />
      </div>
      {TABLEAUX.map((t) => (
        <section key={t.id} className="tableau" data-groupe={t.id}>
          <h2>{t.titre}</h2>
          <p>{t.aide}</p>
          <div className="tableau-grille" style={{ "--cols": t.colonnes.length } as CSSProperties}>
            {HIRAGANA.filter((k) => k.groupe === t.id).map((k) => (
              <button
                key={k.car} style={{ gridColumn: colonne(k, t.colonnes) }} aria-pressed={choisi === k}
                onClick={() => { setChoisi(k); void dire(sonKana(k.car)); }}
              >
                <b lang="ja">{ecrit(k.car)}{vue === "deux" && <> <span>{enKatakana(k.car)}</span></>}</b>
                <small>{k.romaji}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
    </Volets>
  );
}
