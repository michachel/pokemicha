import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : le site marche aussi bien sur michachel.github.io/pokemicha que sur pokeapp.michachel.fr.
  base: "./",
});
