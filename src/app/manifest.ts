import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bhabhi Thulla AI – Personal Strategy Assistant",
    short_name: "Bhabhi Thulla AI",
    description:
      "Mobile-first offline assistant for tracking physical Bhabhi Thulla games, friend statistics, and optional card strategy.",
    start_url: "/",
    display: "standalone",
    background_color: "#071f15",
    theme_color: "#0b2e1f",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
