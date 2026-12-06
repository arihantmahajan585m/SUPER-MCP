export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://super-mcp.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "SUPER-MCP";

export const SITE_DESCRIPTION =
  "Discover community hazards, corroborate public evidence, enforce human approval gates, and require verified Proof of Resolution before closing any incident.";
