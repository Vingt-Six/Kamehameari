import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Exercice, Progres } from "./apprentissage";
import { aKanji, enKana, motJuste, traduction } from "./vocab";
import { Avancement, Icone } from "./Dessins";
import { Details, Exemple, lectureDe } from "./Fiche";
import { dire, sonExemple, sonMot, taire } from "./voix";

const CONSIGNES = {
  decouvrir: "Nouveau mot",
  reconnaitre: "Que veut dire ce mot ?",
  retrouver: "Comment dit-on en japonais ?",
  ecrire: "Écris-le en japonais",
  utiliser: "Complète la phrase",
  lire: "Comment ça se lit ?",
};

/** Le mot le plus grand possible, sans déborder du volet. */
function taille(texte: string, japonais: boolean) {
  const mots = texte.split(/[\s／]+/).map((m) => m.length);
  const largeur = Math.max(...mots, texte.length > 9 ? texte.length / 2 : texte.length) * (japonais ? 1.02 : 0.64);
  return { fontSize: `clamp(1.375rem, ${(96 / largeur).toFixed(1)}cqi, var(${japonais ? "--grand" : "--grand-fr"}))` };
}

export function Seance(p: {
  cle: string;
  exo: Exercice;
  progres: Progres;
  avancement: ReactNode;
  /** Part déjà faite, de 0 à 1 ; absente en mode sans fin. */
  part?: number;
  onReponse: (juste: boolean) => void;
  onQuitter: () => void;
}) {
  return <Question key={p.cle} {...p} />;
}

/** Une question. Remontée à chaque nouvelle clé : l'état repart de zéro. */
function Question(p: Parameters<typeof Seance>[0]) {
  const { exo } = p;
  const { mot, type } = exo;
  const [resultat, setResultat] = useState<{ juste: boolean; cle?: string } | null>(null);
  const [texte, setTexte] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const fait = useRef(false);

  function continuer(juste: boolean) {
    if (fait.current) return;
    fait.current = true;
    p.onReponse(juste);
  }
  function repondre(juste: boolean, cle?: string) {
    if (resultat) return;
    setResultat({ juste, cle });
  }

  // après une bonne réponse, le mot apparaît dans une phrase du livre
  const montreExemple = !exo.exemple && type !== "lire" && mot.exemples.length > 0;
  const auto = p.progres.sonAuto;
  const sonQuestion = type === "decouvrir" || type === "reconnaitre";
  // le mot japonais est déjà affiché : l'entendre ne donne pas la réponse
  useEffect(() => {
    if (auto && sonQuestion) dire(sonMot(mot));
    return taire;
  }, []);

  useEffect(() => {
    if (!resultat) return;
    let actif = true;
    const ecoute = auto && !sonQuestion
      ? dire(exo.exemple ? sonExemple(mot.id, exo.rang ?? 0, exo.exemple) : sonMot(mot))
      : Promise.resolve();
    const pause = new Promise((ok) => setTimeout(ok, montreExemple ? 1500 : 850));
    if (resultat.juste) Promise.all([ecoute, pause]).then(() => actif && continuer(true));
    return () => {
      actif = false;
    };
  }, [resultat]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.isComposing || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") return p.onQuitter();
      if (e.key === "Enter" && (resultat || type === "decouvrir")) {
        e.preventDefault();
        continuer(resultat ? resultat.juste : true);
      } else if (!resultat && /^[1-4]$/.test(e.key)) {
        const o = exo.options[Number(e.key) - 1];
        if (o) repondre(o.juste, o.cle);
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  function valider(e: FormEvent) {
    e.preventDefault();
    if (texte.trim()) repondre([mot, ...(exo.aussi ?? [])].some((m) => motJuste(m, texte)));
  }

  const montreJa = type === "decouvrir" || type === "reconnaitre" || type === "lire";
  const revele = !!resultat || type === "decouvrir";
  const sujet = montreJa ? mot.ja : traduction(mot);
  const lecture = aKanji(mot.ja) ? lectureDe(mot) : "";
  const apercu = type === "ecrire" && !resultat && /[a-z]/i.test(texte) ? enKana(texte) : "";

  return (
    <div className="exo">
      {/* toucher le volet après une bonne réponse : passer tout de suite à la suite */}
      <section className="scene" aria-live="polite" onClick={() => resultat?.juste && continuer(true)}>
        <div className="entete"><button className="discret" onClick={p.onQuitter}>Quitter</button><span>{p.avancement}</span></div>
        {p.part !== undefined && <Avancement part={p.part} />}
        <div className="scene-mot">
          <p className="consigne">{CONSIGNES[type]}</p>
          {exo.exemple ? (
            <Exemple lignes={exo.exemple} lectures={p.progres.lectures || revele} cache={!resultat} />
          ) : (
            <>
              <p className="sujet" lang={montreJa ? "ja" : undefined} style={taille(sujet, montreJa)}>{sujet.replace(/／/g, "／\u200b")}</p>
              {montreJa && type !== "lire" && lecture && (p.progres.lectures || revele) && (
                <p className="sous" lang="ja">{lecture}</p>
              )}
              {type === "lire" && <p className="sous">{mot.fr[0]}</p>}
              {!montreJa && mot.precision_fr && <p className="sous">{mot.precision_fr}</p>}
              {type === "decouvrir" && <p className="revele">{traduction(mot)}</p>}
              {(type === "retrouver" || type === "ecrire") && resultat && (
                <p className="revele" lang="ja">{mot.ja}{lecture && <small> {lecture}</small>}</p>
              )}
            </>
          )}
        </div>
        <div className="scene-bas">
          {resultat?.juste && montreExemple && <Exemple lignes={mot.exemples[0]} lectures={p.progres.lectures} />}
        </div>
      </section>

      <div className="reponses">
      {type === "decouvrir" && (
        <div className="fiche"><Details mot={mot} lectures={p.progres.lectures} vus={p.progres.signes} /></div>
      )}

      {exo.options.length > 0 && (
        <div className={`options ${type === "reconnaitre" ? "options-texte" : ""}`}>
          {exo.options.map((o, i) => {
            const etat = !resultat ? "" : o.juste ? "juste" : o.cle === resultat.cle ? "faux" : "eteint";
            return (
              <button
                key={o.cle}
                className={`option ${etat}`}
                disabled={!!resultat}
                lang={type === "reconnaitre" ? undefined : "ja"}
                onClick={() => repondre(o.juste, o.cle)}
              >
                <span>
                  {o.texte}
                  {o.precision && <small>{o.precision}</small>}
                </span>
                <kbd aria-hidden>{etat === "juste" || etat === "faux" ? <Icone nom={etat} /> : i + 1}</kbd>
              </button>
            );
          })}
        </div>
      )}

      {type === "ecrire" && (
        <form className="saisie" onSubmit={valider}>
          <div className={`champ ${resultat ? (resultat.juste ? "juste" : "faux") : ""}`}>
            <input
              ref={champ}
              autoFocus
              value={texte}
              readOnly={!!resultat}
              onChange={(e) => setTexte(e.target.value)}
              aria-label="Ta réponse en romaji ou en kana"
              placeholder="En romaji ou en kana"
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            {!resultat && <button className="principal" disabled={!texte.trim()} onPointerDown={(e) => e.preventDefault()}>Valider</button>}
          </div>
          <p className="apercu" lang="ja">{apercu}</p>
        </form>
      )}

      <div className="actions">
        {type === "decouvrir" ? (
          <button className="principal" autoFocus onClick={() => continuer(true)}>J'ai lu, continuer</button>
        ) : resultat && !resultat.juste ? (
          <button className="principal" onPointerDown={(e) => e.preventDefault()} onClick={() => continuer(false)}>Continuer</button>
        ) : (
          !resultat && (
            <button className="discret" onPointerDown={(e) => e.preventDefault()} onClick={() => repondre(false)}>
              Je ne sais pas
            </button>
          )
        )}
      </div>
      {resultat && !resultat.juste && type === "ecrire" && texte.trim() && (
        <button className="discret" onClick={() => continuer(true)}>C'était une faute de frappe, compter juste</button>
      )}
      {resultat && !resultat.juste && type !== "lire" && (
        <div className="fiche fiche-erreur"><Details mot={mot} lectures titre /></div>
      )}
      </div>
    </div>
  );
}
