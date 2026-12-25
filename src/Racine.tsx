import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { App } from "./App";
import { distantDe, supabase } from "./compte";
import { choisirCompte } from "./stockage";

/** Choisit qui utilise l'app : personne (local), un compte, ou l'écran de connexion. */
export function Racine() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const id = session?.user.id;
  // avant le premier affichage du compte : sa progression locale, et celle faite sans compte
  const distant = useMemo(() => {
    choisirCompte(id ?? null);
    return id ? distantDe(id) : null;
  }, [id]);
  if (session === undefined) return null;
  return (
    <App
      key={id ?? "sans"} mode={!supabase ? "local" : id ? "connecte" : "deconnecte"}
      compte={id && distant ? { id, email: session!.user.email ?? "", motDePasse: !!session!.user.app_metadata.providers?.includes("email"), distant } : null}
    />
  );
}
