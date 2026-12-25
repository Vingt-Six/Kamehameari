import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// base relative : le site marche aussi dans un sous-dossier GitHub Pages
export default defineConfig({
  base: "./",
  plugins: [react()],
  // les tests ne parlent jamais au vrai Supabase
  test: { env: { VITE_SUPABASE_URL: "", VITE_SUPABASE_CLE: "" } },
  server: { watch: { ignored: ["**/outils/**", "**/contenu/audio/**"] } },
});
