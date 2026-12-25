import { useEffect, useState } from "react";
import type { Contexte } from "./Ecrans";
import { Avancement, Icone, Jauge, Volets } from "./Dessins";
import { Ecouter } from "./Fiche";
import { melanger } from "./regles";
import { LECONS, type ExempleSigne, type Lecon } from "./signes";
import { dire, sonSigne, taire } from "./voix";

type P = Pick<Contexte, "progres" | "maj">;

export function ListeSignes({ progres }: P) {
  return (
    <Volets
      theme="signes" enseigne="ー～っ" titre="Les petits signes" retour={{ href: "#/parcours", nom: "Parcours" }}
      aide="Le tiret, la vague, le petit tsu… Ce qu'on croise partout et que personne n'explique."
    >
      <ol className="signes">
        {LECONS.map((l) => (
          <li key={l.id}>
            <a href={`#/signes/${l.id}`}>
              <b className="signe" lang="ja">{l.signe}</b>
              <span><b>{l.nom}</b><small>{l.resume}</small></span>
              <Jauge part={progres.signes.includes(l.id) ? 1 : 0} />
            </a>
          </li>
        ))}
      </ol>
    </Volets>
  );
}

const Mot = ({ m }: { m: ExempleSigne }) => (
  <div className="mot-signe">
    <Ecouter son={sonSigne(m.son ?? m.ja)} />
    <p><b lang="ja">{m.ja}</b><span>{m.ro}</span><small>{m.fr}</small></p>
  </div>
);

export function PageLecon({ id, progres, maj }: P & { id: string }) {
  const i = LECONS.findIndex((l) => l.id === id);
  const l = LECONS[i];
  const [quiz, setQuiz] = useState(false);
  if (quiz)
    return (
      <QuizSigne
        lecon={l} suivante={LECONS[i + 1]} sonAuto={progres.sonAuto}
        onReussi={() => maj((p) => (p.signes.includes(id) ? p : { ...p, signes: [...p.signes, id] }))}
        onFin={() => setQuiz(false)}
      />
    );
  return (
    <Volets
      theme="signes" enseigne={l.signe.replace(/\s/g, "")} titre={l.nom} aide={l.resume} retour={{ href: "#/signes", nom: "Tous les signes" }}
      actions={<p className="boutons"><button className="principal" onClick={() => setQuiz(true)}>Vérifier que j'ai compris</button></p>}
    >
      <section className="texte">
        {l.texte.map((t) => <p key={t}>{t}</p>)}
        {l.exemples.map((m) => <Mot key={m.ja} m={m} />)}
      </section>
      {l.paires.length > 0 && (
        <section>
          <h2>Écoute la différence</h2>
          {l.paires.map((x) => <div key={x[0].ja} className="paire">{x.map((m) => <Mot key={m.ja} m={m} />)}</div>)}
        </section>
      )}
      {l.taper && <p className="astuce"><b>Clavier</b><span>{l.taper}</span></p>}
      <button className="principal fin-lecon" onClick={() => setQuiz(true)}>Vérifier que j'ai compris</button>
    </Volets>
  );
}

function QuizSigne(p: { lecon: Lecon; suivante?: Lecon; sonAuto: boolean; onReussi: () => void; onFin: () => void }) {
  const [file, setFile] = useState(() => p.lecon.questions.map((q) => ({ ...q, bonne: q.options[0], options: melanger(q.options) })));
  const [n, setN] = useState(0);
  const [choix, setChoix] = useState<string | null>(null);
  const total = p.lecon.questions.length;
  const q = file[0];

  useEffect(() => {
    if (q?.son) dire(sonSigne(q.son));
    if (!q) p.onReussi();
    return taire;
  }, [n]);

  function suite() {
    if (choix === null) return;
    // une question ratée revient à la fin
    setFile(choix === q.bonne ? file.slice(1) : [...file.slice(1), { ...q, options: melanger(q.options) }]);
    setChoix(null);
    setN(n + 1);
  }
  useEffect(() => {
    if (choix !== null && choix === q?.bonne) {
      const t = setTimeout(suite, 900);
      return () => clearTimeout(t);
    }
  }, [choix]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !q) return;
      if (e.key === "Enter" && choix !== null) {
        e.preventDefault();
        suite();
      } else if (choix === null && q.options[Number(e.key) - 1]) setChoix(q.options[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  });

  if (!q)
    return (
      <Volets theme="signes" enseigne="できた" titre="C'est compris" aide={p.lecon.resume}>
        <div className="actions-bilan">
          {p.suivante && <a className="principal" href={`#/signes/${p.suivante.id}`}>Leçon suivante : {p.suivante.nom.toLowerCase()}</a>}
          <a className="secondaire" href="#/signes">Tous les signes</a>
        </div>
      </Volets>
    );
  const japonais = !!q.son || /[ぁ-ヶ]/.test(q.bonne);
  return (
    <div className="exo" data-theme="signes">
      <section className="scene" aria-live="polite">
        <div className="entete"><button className="discret" onClick={p.onFin}>Revoir la leçon</button><span>Encore {file.length}</span></div>
        <Avancement part={(total - file.length) / total} />
        <div className="scene-mot">
          <p className="consigne">{q.son ? "Qu'est-ce que tu entends ?" : q.q}</p>
          {q.son ? <Ecouter son={sonSigne(q.son)} nom="Réécouter" />
            : <p className="sujet" lang="ja" style={{ fontSize: `clamp(1.5rem, ${92 / Math.max(2, (q.ja ?? p.lecon.signe).length)}cqi, var(--grand))` }}>{q.ja ?? p.lecon.signe}</p>}
        </div>
        <div className="scene-bas" />
      </section>
      <div className="reponses">
        <div className="options">
          {q.options.map((o, i) => {
            const etat = choix === null ? "" : o === q.bonne ? "juste" : o === choix ? "faux" : "eteint";
            return (
              <button key={o} className={`option ${etat}`} disabled={choix !== null} lang={japonais ? "ja" : undefined} onClick={() => setChoix(o)}>
                <span>{o}</span>
                <kbd aria-hidden>{etat === "juste" || etat === "faux" ? <Icone nom={etat} /> : i + 1}</kbd>
              </button>
            );
          })}
        </div>
        {choix !== null && choix !== q.bonne && (
          <div className="actions"><button className="principal" autoFocus onClick={suite}>Continuer</button></div>
        )}
      </div>
    </div>
  );
}
