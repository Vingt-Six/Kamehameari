import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import type { Kana } from "./kana";
import { choix, estJuste, tirer, type Reglages, type Stats } from "./regles";
import { ecrireStats, lireStats } from "./stockage";
import { ClavierKana } from "./ClavierKana";
import { Avancement, Icone } from "./Dessins";
import { dire, sonKana } from "./voix";

export interface Reponse {
  kana: Kana;
  juste: boolean;
}
interface Question {
  kana: Kana;
  options: Kana[];
}

const PAUSE_JUSTE = 700;
const noter = (s: Stats, car: string, juste: boolean): Stats => {
  const a = s[car] ?? { ok: 0, ko: 0 };
  return { ...s, [car]: juste ? { ...a, ok: a.ok + 1 } : { ...a, ko: a.ko + 1 } };
};
// garde le clavier du téléphone ouvert quand on touche un bouton
const garderFocus = (e: PointerEvent) => e.preventDefault();

export function Quiz(p: { pool: Kana[]; reglages: Reglages; sonAuto: boolean; onFin: (r: Reponse[]) => void }) {
  const { sens, difficulte, longueur } = p.reglages;
  const versRomaji = sens === "kana-romaji";
  const [reponses, setReponses] = useState<Reponse[]>([]);
  const [question, setQuestion] = useState<Question>(() => nouvelle([]));
  const [resultat, setResultat] = useState<{ juste: boolean; donnee?: string } | null>(null);
  const [texte, setTexte] = useState("");
  const champ = useRef<HTMLInputElement>(null);

  function nouvelle(faites: Reponse[]): Question {
    const partie = faites.reduce((s, r) => noter(s, r.kana.car, r.juste), {} as Stats);
    const kana = tirer(p.pool, partie, lireStats(), faites.map((r) => r.kana.car));
    return { kana, options: difficulte === "facile" ? choix(kana) : [] };
  }

  function repondre(juste: boolean, donnee?: string) {
    if (resultat) return;
    ecrireStats(noter(lireStats(), question.kana.car, juste));
    setReponses([...reponses, { kana: question.kana, juste }]);
    setResultat({ juste, donnee });
    if (p.sonAuto) dire(sonKana(question.kana.car));
  }

  function suivante() {
    if (longueur && reponses.length >= longueur) return p.onFin(reponses);
    setQuestion(nouvelle(reponses));
    setResultat(null);
    setTexte("");
  }

  useEffect(() => {
    if (!resultat?.juste) return;
    const t = setTimeout(suivante, PAUSE_JUSTE);
    return () => clearTimeout(t);
  }, [resultat]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.isComposing || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (resultat && !resultat.juste && e.key === "Enter") {
        e.preventDefault();
        suivante();
      } else if (!resultat && difficulte === "facile") {
        const o = question.options[Number(e.key) - 1];
        if (o) repondre(o === question.kana, o.car);
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  function valider(e: FormEvent) {
    e.preventDefault();
    if (!resultat && texte.trim()) repondre(estJuste(question.kana, sens, texte), texte.trim());
    champ.current?.focus();
  }

  const { kana, options } = question;
  const precedente = resultat ? reponses[reponses.length - 2] : reponses[reponses.length - 1];
  const numero = resultat ? reponses.length : reponses.length + 1;
  const nomEcriture = kana.ecriture === "hiragana" ? "hiragana" : "katakana";

  return (
    <div className="exo" data-groupe={kana.groupe}>
      <section className="scene" aria-live="polite">
        <div className="entete">
          <button className="discret" onClick={() => p.onFin(reponses)}>Terminer</button>
          <span>{longueur ? `${numero} sur ${longueur}` : `Question ${numero}`}</span>
        </div>
        {longueur > 0 && <Avancement part={reponses.length / longueur} />}
        <div className="scene-mot">
          <p className="consigne">{versRomaji ? "En romaji ?" : `En ${nomEcriture} ?`}</p>
          <p className="sujet" lang={versRomaji ? "ja" : undefined} style={{ fontSize: `min(${versRomaji ? 46 : 30}cqi, var(--grand))` }}>
            {versRomaji ? kana.car : kana.romaji}
          </p>
          <p className="revele" lang={versRomaji ? undefined : "ja"}>{resultat && (versRomaji ? kana.romaji : kana.car)}</p>
        </div>
        <div className="scene-bas">
          {precedente && (
            <p className="precedente">
              <span lang="ja">{precedente.kana.car}</span> {precedente.kana.romaji}{" "}
              <b>{precedente.juste ? "juste" : "raté"}</b>
            </p>
          )}
        </div>
      </section>

      <div className="reponses">
      {difficulte === "facile" ? (
        <div className="options">
          {options.map((o, i) => {
            const etat = !resultat ? "" : o === kana ? "juste" : o.car === resultat.donnee ? "faux" : "eteint";
            return (
              <button
                key={o.car}
                className={`option ${etat}`}
                disabled={!!resultat}
                lang={versRomaji ? undefined : "ja"}
                onClick={() => repondre(o === kana, o.car)}
              >
                {versRomaji ? o.romaji : o.car}
                <kbd aria-hidden>{etat === "juste" || etat === "faux" ? <Icone nom={etat} /> : i + 1}</kbd>
              </button>
            );
          })}
        </div>
      ) : (
        <form className="saisie" onSubmit={valider}>
          <div className={`champ ${resultat ? (resultat.juste ? "juste" : "faux") : ""}`}>
            <input
              ref={champ}
              autoFocus
              value={texte}
              readOnly={!!resultat}
              onChange={(e) => setTexte(e.target.value)}
              aria-label={versRomaji ? "Ta réponse en romaji" : `Ta réponse en ${nomEcriture}`}
              placeholder={versRomaji ? "Écris en romaji" : "Écris en kana"}
              lang={versRomaji ? "en" : "ja"}
              inputMode={versRomaji ? "text" : "none"}
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            {!resultat && (
              <button className="principal" disabled={!texte.trim()} onPointerDown={garderFocus}>
                Valider
              </button>
            )}
          </div>
          {!versRomaji && !resultat && (
            <ClavierKana ecriture={kana.ecriture} texte={texte} onChange={setTexte} />
          )}
        </form>
      )}

      <div className="actions">
        {resultat && !resultat.juste ? (
          <button className="principal" onPointerDown={garderFocus} onClick={suivante}>
            {longueur && reponses.length >= longueur ? "Voir le bilan" : "Continuer"}
          </button>
        ) : (
          <>
            {!resultat && (
              <button className="discret" onPointerDown={garderFocus} onClick={() => repondre(false)}>
                Je ne sais pas
              </button>
            )}
          </>
        )}
      </div>
      </div>
    </div>
  );
}
