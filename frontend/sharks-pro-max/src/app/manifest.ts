import type { MetadataRoute } from "next";

// Lets people put the site on their Home Screen. "standalone" opens it without
// the bars of the browser. The name under the icon is "Sharks FPL". The site
// itself is still called Sharks Pro Max.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sharks FPL",
    short_name: "Sharks FPL",
    description: "Fantasy Premier League with friends.",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#2a0c66",
    theme_color: "#2a0c66",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android cuts these into a circle, so they have more purple around them.
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
