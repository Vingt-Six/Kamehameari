import { Volets } from "./Dessins";
import { GROUPES, enKatakana } from "./kana";
import { kanaChoisis, type Reglages } from "./regles";

function basculer<T>(liste: T[], x: T) {
  return liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x];
}

export function Choix<T extends string | number>(p: {
  titre: string;
  nom: string;
  valeur: T;
  options: { v: T; nom: string; aide?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="bloc">
      <legend>{p.titre}</legend>
      <div className="segments">
        {p.options.map((o) => (
          <label key={o.v} className="segment">
            <input type="radio" name={p.nom} checked={p.valeur === o.v} onChange={() => p.onChange(o.v)} />
            <span>
              <b>{o.nom}</b>
              {o.aide && <small>{o.aide}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ReglagesKana(p: { reglages: Reglages; onChange: (r: Reglages) => void; onJouer: () => void }) {
  const r = p.reglages;
  const maj = (x: Partial<Reglages>) => p.onChange({ ...r, ...x });
  const n = kanaChoisis(r).length;
  const kataSeul = r.ecritures.length === 1 && r.ecritures[0] === "katakana";
  const versRomaji = r.sens === "kana-romaji";

  return (
    <Volets theme="kana" enseigne={kataSeul ? "カナ" : "かな"} titre="Quiz de kana" aide="Choisis ce que tu veux réviser. Les kana ratés reviennent plus souvent."
      actions={<p className="boutons"><a className="secondaire" href="#/tableau">Voir le tableau</a></p>}>
    <form
      className="accueil"
      onSubmit={(e) => {
        e.preventDefault();
        if (n) p.onJouer();
      }}
    >
      <fieldset className="bloc">
        <legend>Écriture</legend>
        <div className="segments">
          {(["hiragana", "katakana"] as const).map((e) => (
            <label key={e} className="segment">
              <input
                type="checkbox"
                checked={r.ecritures.includes(e)}
                onChange={() => maj({ ecritures: basculer(r.ecritures, e) })}
              />
              <span>
                <b>{e === "hiragana" ? "Hiragana" : "Katakana"}</b>
                <small lang="ja">{e === "hiragana" ? "ひらがな" : "カタカナ"}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="bloc">
        <legend>Kana à réviser</legend>
        <div className="lignes">
          {GROUPES.map((g) => (
            <label key={g.id} className="ligne" data-groupe={g.id}>
              <input
                type="checkbox"
                checked={r.groupes.includes(g.id)}
                onChange={() => maj({ groupes: basculer(r.groupes, g.id) })}
              />
              <span className="pastille" lang="ja" aria-hidden>
                {kataSeul ? enKatakana(g.exemple) : g.exemple}
              </span>
              <span className="ligne-texte">
                <b>{g.nom}</b>
                <small lang="ja">{kataSeul ? enKatakana(g.detail) : g.detail}</small>
              </span>
              <span className="coche" aria-hidden />
            </label>
          ))}
        </div>
      </fieldset>

      <Choix
        titre="Sens"
        nom="sens"
        valeur={r.sens}
        onChange={(sens) => maj({ sens })}
        options={[
          { v: "kana-romaji", nom: "Kana vers romaji", aide: "Tu vois か" },
          { v: "romaji-kana", nom: "Romaji vers kana", aide: "Tu vois ka" },
        ]}
      />
      <Choix
        titre="Difficulté"
        nom="difficulte"
        valeur={r.difficulte}
        onChange={(difficulte) => maj({ difficulte })}
        options={[
          { v: "facile", nom: "Facile", aide: "4 réponses au choix" },
          { v: "difficile", nom: "Difficile", aide: versRomaji ? "Au clavier" : "Au clavier kana" },
        ]}
      />
      <Choix
        titre="Questions"
        nom="longueur"
        valeur={r.longueur}
        onChange={(longueur) => maj({ longueur })}
        options={[
          { v: 10, nom: "10" },
          { v: 20, nom: "20" },
          { v: 50, nom: "50" },
          { v: 0, nom: "Sans fin" },
        ]}
      />

      <div className="depart">
        <button className="principal" disabled={!n}>
          {n
            ? `Commencer avec ${n} kana`
            : r.ecritures.length
              ? "Choisis au moins un groupe de kana"
              : "Choisis hiragana ou katakana"}
        </button>
      </div>
    </form>
    </Volets>
  );
}
