import { defineConfig } from "astro/config";

// Old URLs from earlier versions of the site, kept so inbound links land.
const rolls = ["newfoundland", "corbett", "baku"];

export default defineConfig({
  site: "https://tanay.io",
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
  redirects: {
    "/about": "/",
    "/darkroom": "/photography",
    "/slides": "/photography",
    "/writing": "/",
    "/writing/turkbox": "/turkbox",
    "/projects/turkbox": "/turkbox",
    ...Object.fromEntries(rolls.map((r) => [`/photography/${r}`, `/photography#${r}`])),
  },
  vite: {
    optimizeDeps: {
      include: ["three", "three/examples/jsm/geometries/RoundedBoxGeometry.js"],
    },
  },
});
