/**
 * Envoie le dossier `contenu/` dans l'espace privé Supabase.
 *   node outils/envoyer-contenu.mjs            tout (reprend là où il s'est arrêté)
 *   node outils/envoyer-contenu.mjs --textes   seulement les chapitres, après une correction
 * La clé secrète est demandée ici, jamais enregistrée ni affichée.
 */
import { createClient } from "@supabase/supabase-js";
import { copyFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const stop = (m) => {
  console.error(`\n${m}`);
  process.exit(1);
};
const projet = join(racine, "supabase/projet.env");
if (!existsSync(projet)) stop("Il manque le fichier supabase/projet.env.");
process.loadEnvFile(projet);
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_CLE: publique } = process.env;
if (!url || !publique) stop("Le fichier supabase/projet.env est incomplet.");
if (publique.startsWith("sb_secret_")) stop("Danger : la clé secrète est dans supabase/projet.env. Remplace-la par la clé publique (sb_publishable_...).");

const demander = () => new Promise((ok) => {
  process.stdout.write("Colle la clé secrète (sb_secret_...), elle reste invisible, puis Entrée : ");
  const e = process.stdin;
  let s = "";
  e.setRawMode?.(true);
  e.setEncoding("utf8");
  const lire = (t) => {
    for (const c of t) {
      if (c === "\u0003") process.exit(130);
      if (c === "\r" || c === "\n") {
        e.setRawMode?.(false);
        e.off("data", lire);
        e.pause();
        console.log();
        return ok(s.replace(/\u001b\[20[01]~/g, "").trim());
      }
      s = c === "\u007f" ? s.slice(0, -1) : s + c;
    }
  };
  e.on("data", lire);
});
const secrete = await demander();
if (!secrete) stop("Aucune clé reçue.");
const admin = createClient(url, secrete, { auth: { persistSession: false } });
const casier = admin.storage.from("contenu");

// 1. L'inscription est ouverte à tous : rien ne part sans la protection par code d'invitation
const { data: codes, error: sansCode } = await admin.from("invitations").select("code");
if (sansCode || !codes.length) stop(`Protection par code introuvable${sansCode ? ` (${sansCode.message})` : ""}.\nVérifie la clé, puis supabase/installation.sql.`);
console.log("Livre protégé par code d'invitation : ok");

// 2. Ce qui est déjà en ligne, pour ne renvoyer que le reste
const enLigne = new Map();
async function lister(dossier) {
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await casier.list(dossier, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) stop(`Accès refusé : ${error.message}\nAs-tu lancé supabase/installation.sql, et collé la bonne clé ?`);
    for (const f of data) if (f.metadata) enLigne.set(dossier ? `${dossier}/${f.name}` : f.name, f.metadata.size);
    if (data.length < 1000) return;
  }
}
const textes = readdirSync(join(racine, "contenu")).filter((f) => f.endsWith(".json"));
const sons = process.argv.includes("--textes") ? [] : ["sora", "akashi"].flatMap((v) =>
  readdirSync(join(racine, "contenu/audio", v)).filter((f) => f.endsWith(".m4a")).map((f) => `audio/${v}/${f}`));
if (sons.length) await Promise.all([lister("audio/sora"), lister("audio/akashi")]);
const file = [...textes, ...sons.filter((f) => enLigne.get(f) !== statSync(join(racine, "contenu", f)).size)];
console.log(`${file.length} fichiers à envoyer, ${sons.length + textes.length - file.length} déjà en ligne`);

// 3. Envoi, 8 fichiers à la fois
let faits = 0;
const rates = [];
const aFaire = [...file];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let f; (f = aFaire.shift()); ) {
    let erreur;
    for (let essai = 0; essai < 3; essai++) {
      ({ error: erreur } = await casier.upload(f, readFileSync(join(racine, "contenu", f)), {
        upsert: true, contentType: f.endsWith(".json") ? "application/json" : "audio/mp4", cacheControl: f.endsWith(".json") ? "0" : "31536000",
      }));
      if (!erreur) break;
      await new Promise((ok) => setTimeout(ok, 1000 * (essai + 1)));
    }
    if (erreur) rates.push(`${f} : ${erreur.message}`);
    process.stdout.write(`\r${++faits} / ${file.length}`);
  }
}));
console.log();
if (rates.length) stop(`${rates.length} fichiers non envoyés, relance la commande.\n${rates.slice(0, 5).join("\n")}`);

// 4. Un inconnu ne doit rien pouvoir lire
const { data: fuite } = await createClient(url, publique, { auth: { persistSession: false } }).storage.from("contenu").download("chapitre-01.json");
const publiqueOk = await fetch(`${url}/storage/v1/object/public/contenu/chapitre-01.json`);
if (fuite || publiqueOk.ok) stop("ATTENTION : le contenu est lisible sans connexion. Relance supabase/installation.sql.");
console.log("Contenu invisible sans connexion : ok");

// 5. Tout est en ligne : l'app passe aux comptes
if (!process.argv.includes("--textes")) copyFileSync(projet, join(racine, ".env"));
console.log("Terminé. L'app demande maintenant une connexion.");
