import { defineConfig } from "astro/config";
import react from "@astrojs/react";

// Legacy URLs from the Gatsby site. Enumerated rather than templated: a
// dynamic redirect key (`/photography/[roll]`) is a dynamic route as far as
// the static build is concerned, and fails without a getStaticPaths. This
// list is frozen history — new rolls and posts don't need entries.
const rolls = ["newfoundland", "corbett", "baku"];
const posts = ["turkbox", "charo", "digital-asia"];

export default defineConfig({
  site: "https://tanay.io",
  integrations: [react()],
  trailingSlash: "ignore",
  redirects: {
    "/about": "/",
    "/photography": "/slides",
    "/writing": "/projects",
    ...Object.fromEntries(rolls.map((r) => [`/photography/${r}`, `/slides?roll=${r}`])),
    ...Object.fromEntries(posts.map((p) => [`/writing/${p}`, `/projects/${p}`])),
  },
  vite: {
    server: {
      watch: { ignored: ["**/_legacy_gatsby/**"] },
    },
  },
});
