import { createClient } from "@supabase/supabase-js";
import type { Dossier, Distant } from "./synchro";

const url = import.meta.env.VITE_SUPABASE_URL;
const cle = import.meta.env.VITE_SUPABASE_CLE;

/** Google renvoie ici avec une erreur dans l'adresse : lue avant que Supabase ne nettoie l'adresse. */
export const retourGoogleRate = !!url && /[?&#]error=/.test(location.search + location.hash);
if (retourGoogleRate) history.replaceState(null, "", location.pathname);

/** Sans configuration, l'app marche comme avant : en local et sans compte. */
export const supabase = url && cle ? createClient(url, cle, { auth: { flowType: "pkce" } }) : null;

/** Le bouton Google n'apparaît que s'il est activé dans Supabase. */
export async function googleActif(): Promise<boolean> {
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: cle! } });
    return (await r.json()).external?.google === true;
  } catch {
    return false;
  }
}

/** Le compte a-t-il entré un code d'invitation ? null : impossible à savoir (réseau). */
export async function estInvite(): Promise<boolean | null> {
  const { data, error } = await supabase!.from("acces").select("user_id").maybeSingle();
  return error ? null : !!data;
}
export async function entrerCode(userId: string, code: string): Promise<"ok" | "faux" | "reseau"> {
  const { error } = await supabase!.from("acces").insert({ user_id: userId, code });
  // 23505 : déjà invité ; 23503 : ce code n'existe pas
  return !error || error.code === "23505" ? "ok" : error.code === "23503" ? "faux" : "reseau";
}

const CACHE = "contenu-prive";
const ouvrirCache = () => ("caches" in window ? caches.open(CACHE).catch(() => null) : Promise.resolve(null));
export const viderCache = () => ("caches" in window ? caches.delete(CACHE).catch(() => false) : Promise.resolve(false));

/**
 * Lit un fichier du livre. Avec Supabase, il vient de l'espace privé et une copie reste sur l'appareil.
 * Les textes sont relus à chaque fois (ils peuvent être corrigés), les sons une seule fois.
 */
export async function lireContenu(chemin: string): Promise<Blob> {
  if (!supabase) {
    const r = await fetch(`${import.meta.env.BASE_URL}contenu/${chemin}`);
    if (!r.ok) throw new Error(String(r.status));
    return r.blob();
  }
  const cache = await ouvrirCache();
  const adresse = `/prive/${chemin}`;
  const copie = async () => (await cache?.match(adresse))?.blob();
  if (chemin.startsWith("audio/")) {
    const c = await copie();
    if (c) return c;
  }
  const { data, error } = await supabase.storage.from("contenu").download(chemin);
  if (data) {
    cache?.put(adresse, new Response(data)).catch(() => {});
    return data;
  }
  const c = await copie();
  if (c) return c;
  throw error;
}

/** La ligne de progression du compte connecté. */
export function distantDe(userId: string): Distant {
  const table = supabase!.from("progressions");
  return {
    async version() {
      const { data, error } = await supabase!.from("progressions").select("version").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data?.version ?? null;
    },
    async lire() {
      const { data, error } = await supabase!.from("progressions").select("donnees, version").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data ? { dossier: data.donnees as Dossier, version: data.version } : null;
    },
    async ecrire(donnees, version) {
      const { data, error } = version === null
        ? await table.insert({ user_id: userId, donnees }).select("version")
        : await table.update({ donnees }).eq("user_id", userId).eq("version", version).select("version");
      // 23505 : un autre appareil vient de créer la ligne
      if (error && error.code !== "23505") throw error;
      return data?.[0]?.version ?? null;
    },
  };
}
