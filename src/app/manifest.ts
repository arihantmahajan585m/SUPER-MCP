import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SUPER-MCP · Evidence-Verified Civic Resolution",
    short_name: "SUPER-MCP",
    description:
      "Civic intelligence platform that refuses to close incidents without Proof of Resolution.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F6F1",
    theme_color: "#92400e",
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
