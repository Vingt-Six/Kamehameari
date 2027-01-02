import { useEffect, useState } from "react";
import { aReviser, faibles, formes, nouveaux, type Progres, type TypeExo } from "./apprentissage";
import { ecrireProgres, lireProgres } from "./stockage";
import { charger, type Mot, type Vocab } from "./vocab";
import { Aujourdhui, compte, Entrainement, motsDe, PageProgres, PageSection, Parcours } from "./Ecrans";
import { KanaModule } from "./KanaModule";
import { TableauKana } from "./TableauKana";
import { estInvite } from "./compte";
import { Connexion, Invitation, MonCompte } from "./EcransCompte";
import { useSynchro, type Distant } from "./synchro";
import { Icone } from "./Dessins";
import { choisirMode, estNuit, lireMode, type Mode } from "./mode";
import { ListeSignes, PageLecon } from "./LeconsSignes";
import { LECONS } from "./signes";
import { choisirVoix } from "./voix";
import { SessionLibre, SessionPlanifiee } from "./Sessions";

function useRoute() {
  const lire = () => location.hash.replace(/^#\/?/, "").split("/");
  const [route, setRoute] = useState(lire);
  useEffect(() => {
    const maj = () => {
      setRoute(lire());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", maj);
    return () => window.removeEventListener("hashchange", maj);
  }, []);
  return route;
}
const aller = (r: string) => {
  location.hash = `#/${r}`;
};

const MENU = [
  { r: "", icone: "jour", nom: "Aujourd'hui", avec: ["", "session"] },
  { r: "parcours", icone: "parcours", nom: "Parcours", avec: ["parcours", "section", "kana-test", "signes", "tableau"] },
  { r: "entrainement", icone: "entrainement", nom: "S'entraîner", avec: ["entrainement", "libre", "kana"] },
  { r: "progres", icone: "progres", nom: "Progrès", avec: ["progres"] },
];

export interface CompteOuvert { id: string; email: string; motDePasse: boolean; distant: Distant }

export function App({ mode: acces, compte: moi }: { mode: "local" | "connecte" | "deconnecte"; compte: CompteOuvert | null }) {
  const [vocab, setVocab] = useState<Vocab | null | undefined>(undefined);
  const [progres, setProgres] = useState<Progres>(lireProgres);
  const [invite, setInvite] = useState<boolean | null>(null);
  const [nom, a = "", b = ""] = useRoute();
  useEffect(() => {
    if (acces === "deconnecte") setVocab(null);
    else void ouvrir();
  }, []);
  async function ouvrir() {
    const v = await charger();
    if (!v && moi) setInvite(await estInvite());
    setVocab(v);
  }
  const synchro = useSynchro(moi?.distant ?? null, progres, setProgres);
  useEffect(() => {
    ecrireProgres(progres);
    choisirVoix(progres.voix);
  }, [progres]);
  const [mode, setMode] = useState<Mode>(lireMode);
  const changerMode = (m: Mode) => {
    choisirMode(m);
    setMode(m);
  };
  const maj = (f: (p: Progres) => Progres) => setProgres((p) => ({ ...f(p), modifie: new Date().toISOString() }));

  if (vocab === undefined) return null;
  const kana = (
    <KanaModule
      key={nom} test={nom === "kana-test"} sonAuto={progres.sonAuto}
      onReussi={() => maj((p) => ({ ...p, kanaOk: true }))}
      onQuitter={() => aller("")}
    />
  );
  // site compilé : le contenu du livre n'y est pas
  const signes = LECONS.some((l) => l.id === a)
    ? <PageLecon key={a} id={a} progres={progres} maj={maj} />
    : <ListeSignes progres={progres} maj={maj} />;
  const monCompte = moi && (
    <MonCompte id={moi.id} email={moi.email} motDePasse={moi.motDePasse} etat={synchro.etat} synchroniser={synchro.lancer} />
  );
  const libre = ["kana", "kana-test", "signes", "tableau"].includes(nom);
  if (!vocab && moi && invite === false && !libre)
    return <main className="sans-menu"><Invitation id={moi.id} onEntre={ouvrir}>{monCompte}</Invitation></main>;
  if (!vocab && moi && invite !== false)
    return (
      <main className="page">
        <h1>Contenu introuvable</h1>
        <p className="intro">Vérifie ton réseau, puis réessaie. Ta progression est en sécurité.</p>
        <button className="principal" onClick={() => location.reload()}>Réessayer</button>
      </main>
    );
  if (!vocab && acces === "deconnecte" && !libre) return <main className="sans-menu"><Connexion /></main>;
  if (!vocab)
    return (
      <main>
        <p className="menu-reduit">{acces !== "local" && <a href="#/">{moi ? "Mon compte" : "Connexion"}</a>}<a href="#/kana">Quiz de kana</a><a href="#/tableau">Tableau</a><a href="#/signes">Petits signes</a></p>
        {nom === "signes" ? signes : nom === "tableau" ? <TableauKana /> : kana}
      </main>
    );

  const [c, s] = a.split("-").map(Number);
  const existe = !!vocab.chapitres[c - 1]?.sections[(s || 1) - 1];
  const ctx = { vocab, progres, maj };

  function ecran() {
    if (!vocab) return null;
    switch (nom) {
      case "session": {
        const d = new Date();
        const section = a && existe;
        const neufs = section
          ? motsDe(vocab, c, s).filter((m) => !progres.mots[m.id]).slice(0, progres.parJour || 10)
          : nouveaux(vocab, progres, d);
        return (
          <SessionPlanifiee
            key={`session-${a}`} {...ctx} neufs={neufs} revisions={section ? [] : aReviser(vocab, progres, d)}
            onFin={() => aller(section ? `section/${a}` : "")}
          />
        );
      }
      case "libre": {
        const pool: Mot[] =
          a === "vus" ? vocab.mots.filter((m) => progres.mots[m.id])
          : a === "faibles" ? faibles(vocab, progres)
          : a === "formes" ? formes(vocab)
          : existe ? motsDe(vocab, c, s) : [];
        if (!pool.length) return <Entrainement {...ctx} />;
        return (
          <SessionLibre
            key={`${a}-${b}`} {...ctx} pool={pool} type={a === "formes" ? "lire" : ((b || "melange") as TypeExo | "melange")}
            onFin={() => aller(s ? `section/${a}` : "entrainement")}
          />
        );
      }
      case "section": return existe ? <PageSection {...ctx} c={c} s={s} /> : <Parcours {...ctx} />;
      case "parcours": return <Parcours {...ctx} />;
      case "entrainement": return <Entrainement {...ctx} />;
      case "progres": return <PageProgres {...ctx} mode={mode} onMode={changerMode}>
        {monCompte}
      </PageProgres>;
      case "signes": return signes;
      case "tableau": return <TableauKana />;
      case "kana":
      case "kana-test": return kana;
      default: return <Aujourdhui {...ctx} />;
    }
  }

  const { appris, total } = compte(vocab.mots, progres);
  return (
    <div className="coque">
      <main>{ecran()}</main>
      <nav className="menu" aria-label="Menu">
        <p className="logo">Kamehameari</p>
        <p className="total">{appris} sur {total} appris</p>
        <ul>
          {MENU.map((m) => (
            <li key={m.r}><a href={`#/${m.r}`} aria-current={m.avec.includes(nom) ? "page" : undefined}><Icone nom={m.icone} />{m.nom}</a></li>
          ))}
        </ul>
        <button className="bascule" onClick={() => changerMode(estNuit(mode) ? "jour" : "nuit")}>{estNuit(mode) ? "Jour" : "Nuit"}</button>
      </nav>
    </div>
  );
}
