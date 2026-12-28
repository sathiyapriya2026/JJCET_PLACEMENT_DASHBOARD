import type { MetadataRoute } from "next";

// Web app manifest: used by the Android app and by "Add to Home screen".
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JJCET Placement Dashboard",
    short_name: "JJCET Placement",
    description: "Placement cell management for JJCET",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0d1642",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
