import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { entrerCode, googleActif, retourGoogleRate, supabase, viderCache } from "./compte";
import { Volets } from "./Dessins";
import { oublierCompte } from "./stockage";
import type { EtatSynchro } from "./synchro";

const LogoGoogle = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const ERREURS: Record<string, string> = {
  invalid_credentials: "E-mail ou mot de passe incorrect.",
  email_not_confirmed: "Confirme d'abord ton adresse avec le lien reçu par e-mail.",
  user_already_exists: "Un compte existe déjà avec cet e-mail. Connecte-toi.",
  weak_password: "Mot de passe trop simple : essaie plus long.",
  signup_disabled: "Les inscriptions sont fermées pour le moment.",
  email_address_invalid: "Cette adresse e-mail n'est pas acceptée.",
  over_request_rate_limit: "Trop d'essais. Attends quelques minutes.",
  over_email_send_rate_limit: "Trop d'inscriptions en ce moment. Réessaie dans une heure.",
  email_address_not_authorized: "L'inscription par e-mail n'est pas encore ouverte.",
};

export function Connexion() {
  const [nouveau, setNouveau] = useState(false);
  const [email, setEmail] = useState("");
  const [passe, setPasse] = useState("");
  const [encore, setEncore] = useState("");
  const [message, setMessage] = useState(retourGoogleRate ? "La connexion avec Google n'a pas abouti. Réessaie." : "");
  const [encours, setEncours] = useState(false);
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    googleActif().then(setGoogle);
  }, []);

  async function envoyer(e: FormEvent) {
    e.preventDefault();
    if (nouveau && passe !== encore) return setMessage("Les deux mots de passe ne sont pas identiques.");
    setEncours(true);
    setMessage("");
    const infos = { email: email.trim(), password: passe };
    const { data, error } = nouveau
      ? await supabase!.auth.signUp({ ...infos, options: { emailRedirectTo: location.origin + location.pathname } })
      : await supabase!.auth.signInWithPassword(infos);
    if (data.session) return; // l'app s'ouvre toute seule
    setEncours(false);
    setMessage(!error
      ? "Presque fini : ouvre le lien reçu par e-mail pour confirmer ton adresse."
      : ERREURS[error.code ?? ""] ?? `${nouveau ? "Inscription" : "Connexion"} impossible. Vérifie ton réseau, puis réessaie.`);
  }
  async function avecGoogle() {
    setMessage("");
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } },
    });
    if (error) setMessage("Google ne répond pas. Réessaie.");
  }
  const action = nouveau ? "Créer mon compte" : "Se connecter";
  return (
    <Volets
      theme={3} enseigne={nouveau ? "はじめまして" : "ようこそ"} titre={nouveau ? "Inscription" : "Connexion"}
      aide="Ta progression te suit sur ton téléphone et ton ordinateur."
    >
      {google && <button className="secondaire google" onClick={avecGoogle}><LogoGoogle />Continuer avec Google</button>}
      <form className="formulaire" onSubmit={envoyer}>
        <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>{nouveau ? "Mot de passe (8 caractères minimum)" : "Mot de passe"}
          <input
            type="password" autoComplete={nouveau ? "new-password" : "current-password"} required minLength={nouveau ? 8 : undefined}
            value={passe} onChange={(e) => setPasse(e.target.value)}
          />
        </label>
        {nouveau && (
          <label>Confirme le mot de passe
            <input type="password" autoComplete="new-password" required value={encore} onChange={(e) => setEncore(e.target.value)} />
          </label>
        )}
        <p className="message" role="alert">{message}</p>
        <button className="principal" disabled={encours}>{encours ? "Un instant…" : action}</button>
      </form>
      <p>
        {nouveau ? "Déjà un compte ? " : "Pas encore de compte ? "}
        <button className="lien" onClick={() => { setNouveau(!nouveau); setEncore(""); setMessage(""); }}>{nouveau ? "Se connecter" : "Créer un compte"}</button>
      </p>
      <p className="consigne">Sans compte, tu peux déjà t'entraîner sur les <a href="#/kana">kana</a> et les <a href="#/signes">petits signes</a>.</p>
    </Volets>
  );
}

/** Compte ouvert, mais sans invitation : le contenu du livre reste fermé. */
export function Invitation({ id, onEntre, children }: { id: string; onEntre: () => Promise<void>; children: ReactNode }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [encours, setEncours] = useState(false);
  async function envoyer(e: FormEvent) {
    e.preventDefault();
    setEncours(true);
    setMessage("");
    const r = await entrerCode(id, code.replace(/[^a-z0-9]/gi, "").toUpperCase());
    if (r === "ok") return onEntre();
    setEncours(false);
    setMessage(r === "faux" ? "Ce code n'existe pas. Vérifie-le avec la personne qui t'a invité." : "Vérification impossible. Vérifie ton réseau, puis réessaie.");
  }
  return (
    <Volets theme={3} enseigne="ようこそ" titre="Code d'invitation" aide="Il ouvre les 1046 mots, à entrer une seule fois.">
      <form className="formulaire" onSubmit={envoyer}>
        <label>Ton code<input autoComplete="off" autoCapitalize="characters" spellCheck={false} required value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <p className="message" role="alert">{message}</p>
        <button className="principal" disabled={encours}>{encours ? "Un instant…" : "Ouvrir les mots"}</button>
      </form>
      <p className="consigne">Sans code, tu as déjà les <a href="#/kana">kana</a> et les <a href="#/signes">petits signes</a>, avec ta progression enregistrée.</p>
      {children}
    </Volets>
  );
}

const ETATS: Record<EtatSynchro, string> = {
  local: "",
  encours: "Synchronisation…",
  ok: "Progression enregistrée en ligne.",
  erreur: "Pas de réseau : ta progression est gardée ici et partira dès que possible.",
};

export function MonCompte(p: { id: string; email: string; motDePasse: boolean; etat: EtatSynchro; synchroniser: () => Promise<boolean> }) {
  const [ouvert, setOuvert] = useState(false);
  const [actuel, setActuel] = useState("");
  const [encore, setEncore] = useState("");
  const [passe, setPasse] = useState("");
  const [message, setMessage] = useState("");
  const [sortie, setSortie] = useState(false);

  async function changer(e: FormEvent) {
    e.preventDefault();
    if (passe !== encore) return setMessage("Les deux nouveaux mots de passe ne sont pas identiques.");
    const { error } = await supabase!.auth.updateUser({ password: passe, current_password: actuel });
    setMessage(!error ? "Mot de passe changé."
      : error.code === "weak_password" ? "Mot de passe trop simple : essaie plus long."
      : error.code === "same_password" ? "C'est déjà ton mot de passe actuel."
      : "Changement refusé. Vérifie ton mot de passe actuel.");
    if (error) return;
    setActuel("");
    setPasse("");
    setEncore("");
    setOuvert(false);
  }
  async function sortir() {
    setSortie(true);
    const envoye = await p.synchroniser();
    if (!envoye && !confirm("Tes dernières réponses ne sont pas encore en ligne. Elles resteront sur cet appareil jusqu'à ta prochaine connexion. Te déconnecter ?"))
      return setSortie(false);
    await viderCache();
    await supabase!.auth.signOut({ scope: "local" });
    if (envoye) oublierCompte(p.id);
  }
  return (
    <>
      <h2>Compte</h2>
      <p>{p.email}</p>
      <p className="consigne" role="status">{ETATS[p.etat]}</p>
      {ouvert && (
        <form className="formulaire" onSubmit={changer}>
          <label>Mot de passe actuel<input type="password" autoComplete="current-password" required value={actuel} onChange={(e) => setActuel(e.target.value)} /></label>
          <label>Nouveau mot de passe<input type="password" autoComplete="new-password" required minLength={8} value={passe} onChange={(e) => setPasse(e.target.value)} /></label>
          <label>Confirme le nouveau mot de passe<input type="password" autoComplete="new-password" required value={encore} onChange={(e) => setEncore(e.target.value)} /></label>
          <button className="principal">Changer le mot de passe</button>
        </form>
      )}
      <p className="message" role="alert">{message}</p>
      <p className="boutons">
        {p.motDePasse && !ouvert && <button className="secondaire" onClick={() => { setOuvert(true); setMessage(""); }}>Changer de mot de passe</button>}
        <button className="secondaire" disabled={sortie} onClick={sortir}>{sortie ? "Déconnexion…" : "Se déconnecter"}</button>
      </p>
    </>
  );
}
