import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  aReviser, ajouterBonus, estAppris, faibles, formes, jour, nouveaux, serie, type Progres, type TypeExo,
} from "./apprentissage";
import { aKanji, traduction, type Chapitre, type Mot, type Vocab } from "./vocab";
import { Details, lectureDe } from "./Fiche";
import { Choix } from "./ReglagesKana";
import { ListeMots } from "./Sessions";
import { Jauge, nb, nomChapitre, nomEnseigne, Volets } from "./Dessins";
import type { Mode } from "./mode";
import { LECONS } from "./signes";
import { choisirVoix, dire, sonSigne, VOIX } from "./voix";

export interface Contexte { vocab: Vocab; progres: Progres; maj: (f: (p: Progres) => Progres) => void }

const pluriel = (n: number, un: string, des: string) => `${n} ${n > 1 ? des : un}`;
export const motsDe = (v: Vocab, c: number, s?: number) =>
  v.chapitres[c - 1].mots.filter((m) => !s || m.section === s);
export function compte(mots: Mot[], p: Progres) {
  const vus = mots.filter((m) => p.mots[m.id]).length;
  return { vus, appris: mots.filter((m) => estAppris(p.mots[m.id])).length, total: mots.length };
}

/** Barre : couleur pleine = appris, couleur claire = en cours. */
export function Barre({ vus, appris, total }: { vus: number; appris: number; total: number }) {
  return (
    <span className="barre" role="img" aria-label={`${appris} appris, ${vus - appris} en cours, sur ${total}`}>
      <i style={{ width: `${(vus / total) * 100}%` }} />
      <b style={{ width: `${(appris / total) * 100}%` }} />
    </span>
  );
}

/** Hauteur d'une enseigne : elle suit le nombre de mots du chapitre (de 87 à 125). */
const hauteur = (c: Chapitre) => 0.5 + ((c.mots.length - 87) / 38) * 0.4;

/** L'accueil : une rue d'enseignes, une par chapitre. Celle qu'on choisit s'ouvre. */
export function Aujourdhui({ vocab, progres, maj }: Contexte) {
  const d = new Date();
  const rev = aReviser(vocab, progres, d);
  const neufs = nouveaux(vocab, progres, d);
  const prochain = vocab.mots.find((m) => !progres.mots[m.id]);
  const courant = prochain?.chapitre ?? vocab.chapitres.length;
  const parJour = progres.parJour || 10;
  const [ici, setIci] = useState(courant);
  const rue = useRef<HTMLDivElement>(null);
  const dernier = vocab.chapitres.length;
  const { appris, total } = compte(vocab.mots, progres);

  // téléphone : garde l'enseigne ouverte à l'écran, avec la précédente visible à gauche
  useEffect(() => {
    rue.current?.scrollTo({ left: (ici - 1) * 60 });
  }, [ici]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") setIci((i) => (i === dernier ? 0 : i + 1));
      else if (e.key === "ArrowLeft") setIci((i) => (i === 0 ? dernier : i - 1));
      else if (e.key === "Enter" && document.activeElement === document.body)
        [...document.querySelectorAll<HTMLElement>(".panneau-rue .principal")].find((x) => x.offsetParent)?.click();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, []);

  function panneau() {
    if (ici === 0)
      return (
        <>
          <h1>Pour bien démarrer</h1>
          <p>{progres.kanaOk ? "Kana validés" : "Hiragana, katakana et petits signes"}</p>
          <ul>
            <li><a href="#/tableau">Tableau des kana</a></li>
            <li><a href="#/kana-test">Test de 20 kana</a></li>
            <li><a href="#/signes">Les petits signes, <span lang="ja">ー ～ っ</span></a></li>
          </ul>
          <a className="principal" href="#/kana">S'entraîner aux kana</a>
        </>
      );
    const c = vocab.chapitres[ici - 1];
    const suite = c.sections.find((s) => motsDe(vocab, ici, s.numero).some((m) => !progres.mots[m.id]));
    const k = compte(c.mots, progres);
    let resume = k.vus ? `${k.vus} mots vus sur ${k.total}` : `${k.total} mots`;
    let bouton = suite
      ? <a className="principal" href={`#/session/${ici}-${suite.numero}`}>Apprendre ce chapitre</a>
      : <a className="principal" href={`#/libre/${ici}/melange`}>S'entraîner</a>;
    if (ici === courant) {
      if (rev.length || neufs.length) {
        resume = [neufs.length && pluriel(neufs.length, "nouveau mot", "nouveaux mots"), rev.length && `${rev.length} à revoir`].filter(Boolean).join(", ");
        bouton = <a className="principal" href="#/session">Commencer</a>;
      } else {
        resume = jour(d) in progres.jours ? "Session du jour terminée, à demain" : "Rien à réviser aujourd'hui";
        if (prochain)
          bouton = (
            <a className="principal" href="#/session" onClick={() => maj((p) => ajouterBonus(p, new Date()))}>
              {pluriel(parJour, "mot", "mots")} de plus
            </a>
          );
      }
    }
    return (
      <>
        <h1>{nomChapitre(c)}</h1>
        <p>{resume}</p>
        <ul>{c.sections.map((s) => <li key={s.numero}><a href={`#/section/${ici}-${s.numero}`}>{s.fr}</a></li>)}</ul>
        {bouton}
      </>
    );
  }

  const enseignes = [
    { nom: "かな", num: "あ", titre: "Pour bien démarrer", h: 0.56, theme: "kana" as string | number },
    ...vocab.chapitres.map((c) => ({ nom: nomEnseigne(c), num: String(c.chapitre), titre: `Chapitre ${c.chapitre}, ${nomChapitre(c)}`, h: hauteur(c), theme: c.chapitre })),
  ];
  return (
    <div className="rue-page">
      <p className="rue-haut"><b>Kamehameari</b><span>{appris} sur {total} appris</span></p>
      <div className="rue" ref={rue}>
        {enseignes.map((e, i) => (
          <section
            key={i} className={i === ici ? "ens ici" : "ens"} data-theme={e.theme}
            style={{ ...nb(e.nom), "--h": e.h } as CSSProperties}
            onPointerEnter={(ev) => ev.pointerType === "mouse" && setIci(i)}
            onClick={() => setIci(i)}
          >
            <button className="nom" aria-label={e.titre} aria-expanded={i === ici} onFocus={() => setIci(i)}><span lang="ja">{e.nom}</span></button>
            <span className="num" aria-hidden lang={i ? undefined : "ja"}>{e.num}</span>
            {i === ici && <div className="panneau-rue">{panneau()}</div>}
          </section>
        ))}
      </div>
      <div className="panneau-rue sous-rue" data-theme={ici || "kana"}>{panneau()}</div>
    </div>
  );
}

function Vignette(p: { href: string; theme: string | number; signe: string; titre: ReactNode; aide: string }) {
  return (
    <a className="vignette" href={p.href} data-theme={p.theme}>
      <b className="vignette-signe" lang="ja" aria-hidden>{p.signe}</b>
      <span><b>{p.titre}</b><small>{p.aide}</small></span>
    </a>
  );
}

export function Parcours({ vocab, progres }: Contexte) {
  const ligne = (href: string, titre: ReactNode, aide: string, part: number, compteur?: string) => (
    <li key={href}><a href={href}><Jauge part={part} /><span><b>{titre}</b><small>{aide}</small></span>{compteur && <em>{compteur}</em>}</a></li>
  );
  const kana = progres.kanaOk ? 1 : 0;
  return (
    <div className="page">
      <h1>Parcours</h1>
      <p className="consigne intro">Suis l'ordre conseillé ou ouvre la section que tu veux.</p>
      <ol className="blocs">
        <li className="bloc-chapitre" data-theme="kana">
          <header><p lang="ja" aria-hidden style={nb("かな")}>かな</p><span aria-hidden lang="ja">あ</span></header>
          <div>
            <h2>Pour bien démarrer</h2>
            <ul>
              {ligne("#/tableau", "Tableau des kana", "Tous les kana, à lire et à écouter", kana)}
              {ligne("#/kana", "S'entraîner aux kana", "Hiragana et katakana", kana)}
              {ligne("#/kana-test", "Test de 20 kana", kana ? "Validé" : "Pour passer aux mots", kana)}
              {ligne("#/signes", "Les petits signes", "Tiret, vague, petit tsu…", progres.signes.length / LECONS.length, `${progres.signes.length} sur ${LECONS.length}`)}
            </ul>
          </div>
        </li>
        {vocab.chapitres.map((c) => (
          <li key={c.chapitre} className="bloc-chapitre" data-theme={c.chapitre}>
            <header><p lang="ja" aria-hidden style={nb(nomEnseigne(c))}>{nomEnseigne(c)}</p><span aria-hidden>{c.chapitre}</span></header>
            <div>
              <h2>{nomChapitre(c)}</h2>
              <ul>
                {c.sections.map((s) => {
                  const n = compte(motsDe(vocab, c.chapitre, s.numero), progres);
                  return ligne(`#/section/${c.chapitre}-${s.numero}`, <span lang="ja">{s.ja}</span>, s.fr, n.vus / n.total, `${n.vus} sur ${n.total}`);
                })}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

const statut = (m: Mot, p: Progres) =>
  estAppris(p.mots[m.id]) ? "Appris" : p.mots[m.id] ? "En cours" : "";

export function PageSection({ vocab, progres, c, s }: Contexte & { c: number; s: number }) {
  const section = vocab.chapitres[c - 1].sections[s - 1];
  const mots = motsDe(vocab, c, s);
  const n = compte(mots, progres);
  const reste = Math.min(n.total - n.vus, progres.parJour || 10);
  return (
    <Volets
      theme={c} enseigne={nomEnseigne(vocab.chapitres[c - 1])} retour={{ href: "#/parcours", nom: "Parcours" }}
      titre={<span lang="ja">{section.ja}</span>} aide={<>{section.fr}<br />{n.vus} mots vus sur {n.total}</>}
      actions={
        <p className="boutons">
          {reste > 0 && <a className="principal" href={`#/session/${c}-${s}`}>Apprendre {pluriel(reste, "mot", "mots")}</a>}
          <a className="secondaire" href={`#/libre/${c}-${s}/melange`}>S'entraîner</a>
        </p>
      }
    >
      <div className="lexique">
        {mots.map((m) => (
          <details key={m.id}>
            <summary>
              <b lang="ja">{m.ja}{aKanji(m.ja) && <small> {lectureDe(m)}</small>}</b>
              <span>{traduction(m)}</span>
              <em>{statut(m, progres)}</em>
            </summary>
            <Details mot={m} lectures={progres.lectures} vus={progres.signes} />
          </details>
        ))}
      </div>
    </Volets>
  );
}

export function Entrainement({ vocab, progres }: Contexte) {
  const [source, setSource] = useState(() => sessionStorage.getItem("libre.source") ?? "vus");
  const [type, setType] = useState<TypeExo | "melange">("melange");
  const nFaibles = faibles(vocab, progres).length;
  const nVus = Object.keys(progres.mots).length;
  const n = source === "vus" ? nVus : source === "faibles" ? nFaibles : motsDe(vocab, Number(source)).length;
  return (
    <Volets
      theme={Number(source) || "libre"} enseigne="れんしゅう" titre="S'entraîner"
      aide="Sans fin et sans effet sur tes révisions prévues. Les mots ratés reviennent plus souvent."
    >
      <div className="piles">
        <section className="pile">
          <h2>Les mots</h2>
          <label className="liste-choix">
            Lesquels
            <select value={source} onChange={(e) => { setSource(e.target.value); sessionStorage.setItem("libre.source", e.target.value); }}>
              <option value="vus">Mes mots déjà vus ({nVus})</option>
              <option value="faibles">Mes points faibles ({nFaibles})</option>
              {vocab.chapitres.map((c) => <option key={c.chapitre} value={c.chapitre}>Chapitre {c.chapitre}, {c.fr} ({c.mots.length})</option>)}
            </select>
          </label>
          <Choix
            titre="Exercice" nom="type" valeur={type} onChange={setType}
            options={[
              { v: "melange", nom: "Mélange" },
              { v: "reconnaitre", nom: "Vers français" },
              { v: "retrouver", nom: "Vers japonais" },
              { v: "ecrire", nom: "Écrire" },
              { v: "utiliser", nom: "Phrases" },
            ]}
          />
          {n > 0
            ? <a className="principal" href={`#/libre/${source}/${type}`}>Commencer avec {pluriel(n, "mot", "mots")}</a>
            : <p>{source === "vus" ? "Aucun mot vu pour l'instant. Fais la session du jour ou choisis un chapitre." : "Aucun point faible pour l'instant."}</p>}
        </section>
        <section className="pile">
          <h2>Aussi</h2>
          <Vignette href="#/kana" theme="kana" signe="あ" titre="Kana" aide="Hiragana et katakana, facile ou au clavier" />
          <Vignette href="#/tableau" theme="kana" signe="ア" titre="Tableau des kana" aide="Tous les kana, à lire et à écouter" />
          <Vignette href="#/signes" theme="signes" signe="っ" titre="Les petits signes" aide="Tiret, vague, petit tsu…" />
          <Vignette href="#/libre/formes/lire" theme="formes" signe="3つ" titre="Dates, prix, âges et compteurs" aide={`${formes(vocab).length} formes à savoir lire, comme 1日 et 3つ`} />
        </section>
      </div>
    </Volets>
  );
}

export function PageProgres({ vocab, progres, maj, mode, onMode, children }: Contexte & { mode: Mode; onMode: (m: Mode) => void; children?: ReactNode }) {
  const d = new Date();
  const n = compte(vocab.mots, progres);
  const points = faibles(vocab, progres);
  const suite = serie(progres.jours, d);
  return (
    <Volets
      theme="progres" enseigne={String(n.appris)} titre={<><span className="cache">{n.appris} </span>{n.appris > 1 ? "mots appris" : "mot appris"} sur {n.total}</>}
      aide="Un mot est appris quand l'algorithme estime que tu le retiendras au moins trois semaines."
    >
      <div className="piles">
        <section>
          <h2>Par chapitre</h2>
          <ul className="par-chapitre">
            {vocab.chapitres.map((c) => {
              const k = compte(c.mots, progres);
              return <li key={c.chapitre} data-theme={c.chapitre}><span>{c.chapitre}. {nomChapitre(c)}</span><small>{k.appris} appris, {k.vus} vus sur {k.total}</small><Barre {...k} /></li>;
            })}
          </ul>
        </section>
        <section>
          <h2>Tes points faibles</h2>
          {points.length ? (
            <><ListeMots mots={points.slice(0, 12)} /><p className="boutons"><a className="secondaire" href="#/libre/faibles/melange">M'entraîner dessus</a></p></>
          ) : <p>Ils apparaîtront ici après tes premières erreurs.</p>}
          <h2>Régularité</h2>
          <p>{suite ? `${pluriel(suite, "jour", "jours")} de suite, ${pluriel(progres.jours[jour(d)] ?? 0, "réponse", "réponses")} aujourd'hui.` : "Fais une session aujourd'hui pour lancer ta série."}</p>
          <h2>Réglages</h2>
          <Choix
            titre="Nouveaux mots par jour" nom="parjour" valeur={progres.parJour}
            onChange={(parJour) => maj((p) => ({ ...p, parJour }))}
            options={[5, 10, 15, 20].map((v) => ({ v, nom: String(v) }))}
          />
          <Choix
            titre="Affichage" nom="mode" valeur={mode} onChange={onMode}
            options={[{ v: "auto", nom: "Auto" }, { v: "jour", nom: "Jour" }, { v: "nuit", nom: "Nuit" }]}
          />
          <Choix
            titre="Voix" nom="voix" valeur={progres.voix}
            onChange={(voix) => { maj((p) => ({ ...p, voix })); choisirVoix(voix); dire(sonSigne("わたしは がくせいです。")); }}
            options={VOIX.map((x) => ({ v: x.v, nom: x.nom }))}
          />
          <label className="case">
            <input type="checkbox" checked={progres.sonAuto} onChange={(e) => { const sonAuto = e.target.checked; maj((p) => ({ ...p, sonAuto })); }} />
            Prononcer les mots automatiquement
          </label>
          <label className="case">
            <input type="checkbox" checked={progres.lectures} onChange={(e) => { const lectures = e.target.checked; maj((p) => ({ ...p, lectures })); }} />
            Toujours afficher la lecture des kanji
          </label>
          {children}
          <p className="credit">Voix : {VOIX.map((x) => x.credit).join(", ")}</p>
        </section>
      </div>
    </Volets>
  );
}
