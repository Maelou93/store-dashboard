import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La page Commandes est la page d'accueil du dashboard.
  async redirects() {
    return [{ source: "/", destination: "/commandes", permanent: false }];
  },
  // Les service workers doivent toujours être relus depuis le serveur pour que les mises à jour arrivent.
  async headers() {
    return ["/sw.js"].map((source) => ({
      source,
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      ],
    }));
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "utfs.io",
        port: "",
        pathname: "/**",
      },
    ],
    formats: ["image/webp", "image/avif"],
    // Utiliser le loader d'UploadThing directement au lieu de l'optimisation Vercel
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
  },
};

export default nextConfig;
