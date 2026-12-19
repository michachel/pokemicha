import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/pokemicha/", // nom du repo GitHub (site publié sur GitHub Pages)
});
