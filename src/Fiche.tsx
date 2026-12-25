import { Icone } from "./Dessins";
import { signesDans } from "./signes";
import { dire, sonExemple, sonMot, type Son } from "./voix";
import { aKanji, traduction, type Ligne, type Mot } from "./vocab";

export function Ecouter({ son, nom }: { son: Son; nom?: string }) {
  return (
    <button
      type="button"
      className={nom ? "ecouter" : "ecouter rond"}
      aria-label={nom ? undefined : "Écouter"}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => dire(son)}
    >
      <Icone nom="son" />{nom}
    </button>
  );
}

export function Exemple({ lignes, lectures, cache, son }: { lignes: Ligne[]; lectures: boolean; cache?: boolean; son?: Son }) {
  const phrase = (s: string) => {
    const [a, b, c] = s.split(/[{}]/);
    return b === undefined ? a : (
      <>
        {a}
        {cache ? <span className="trou" role="img" aria-label="mot manquant" /> : <mark>{b}</mark>}
        {c}
      </>
    );
  };
  return (
    <div className="exemple">
      {son && <Ecouter son={son} />}
      {lignes.map((l, i) => (
        <div key={i}>
          <p className="exemple-ja" lang="ja">
            {l.qui && <b className="qui">{l.qui}</b>}
            {phrase(l.ja)}
          </p>
          {lectures && l.lecture && <p className="exemple-lecture" lang="ja">{phrase(l.lecture)}</p>}
          <p className="exemple-fr">{l.fr}</p>
        </div>
      ))}
    </div>
  );
}

export const lectureDe = (m: Mot) => m.reponses_kana[0];

/** Tout ce qu'on sait d'un mot. */
export function Details({ mot: m, lectures, titre, vus = [] }: { mot: Mot; lectures: boolean; titre?: boolean; vus?: string[] }) {
  return (
    <div className="details">
      {titre && (
        <header>
          <p className="details-ja" lang="ja">{m.ja}</p>
          <p className="details-fr">{traduction(m)}</p>
        </header>
      )}
      <Ecouter son={sonMot(m)} nom="Écouter" />
      {m.precision_fr && <p className="precision">{m.precision_fr}</p>}
      <dl>
        {aKanji(m.ja) && <><dt>Lecture</dt><dd lang="ja">{m.reponses_kana.join("、")}</dd></>}
        {m.kanji && m.kanji !== m.ja && <><dt>En kanji</dt><dd lang="ja">{m.kanji}</dd></>}
        {m.verbe && <><dt>Forme polie</dt><dd lang="ja">{m.verbe.masu}</dd><dt>Forme en て</dt><dd lang="ja">{m.verbe.te}</dd></>}
      </dl>
      {m.exemples.map((ex, i) => <Exemple key={i} lignes={ex} lectures={lectures} son={sonExemple(m.id, i, ex)} />)}
      {signesDans(m.ja).filter((l) => !vus.includes(l.id)).slice(0, titre ? 1 : 3).map((l) => (
        <p key={l.id} className="astuce"><b lang="ja">{l.signe}</b><span>{l.resume}</span></p>
      ))}
      {m.note && <p className="note">{m.note.fr}</p>}
      {m.variantes && (
        <ul className="formes" lang="ja">
          {m.variantes.map((f) => <li key={f.ja}><b>{f.ja}</b> {f.reponses_kana.join("、")}</li>)}
        </ul>
      )}
    </div>
  );
}
