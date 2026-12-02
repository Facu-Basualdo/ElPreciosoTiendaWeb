import type { NextConfig } from "next";

const supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://localhost").hostname;

const nextConfig: NextConfig = {
  // Lecturas del catálogo con 'use cache' + cacheTag; ver claude/web/cache-y-revalidacion.md
  cacheComponents: true,
  // El catálogo vive en /catalogo y la portada es la landing. Los links de cuando el
  // catálogo era la portada (/?cat=…, /?q=…, /?fecha=…) siguen andando: Next pasa la
  // query al destino. Sólo las claves conocidas: un "/" limpio es la landing.
  async redirects() {
    const claves = ["cat", "q", "orden", "pagina", "marca", "base", "fecha", "dije", "color"];
    return claves.map((key) => ({
      source: "/",
      has: [{ type: "query" as const, key }],
      destination: "/catalogo",
      permanent: false,
    }));
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost,
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
