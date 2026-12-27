import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from "next/constants.js";

const smallPhotos = [
  "RCJ-cadillac-blue-0",
  "RCJ-cadillac-blue-1",
  "RCJ-mx5-0",
  "RCJ-mx5-1",
  "RCA-CAMCAP-0",
  "RCA-ALFASHIRT-0",
  "RCA-ALFASHIRT-1",
  "RCA-BMWSHIRT-2",
];
const config = {
  distDir: ".next-jacketgrid",
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["drizzle-orm", "sharp", "bcryptjs"],
  experimental: { cpus: 3 },
  async rewrites() {
    // Keep product, sitemap and previously shared image URLs identical.
    return {
      beforeFiles: [
        ...smallPhotos.map((name) => ({
          source: "/photos/" + name + ".webp",
          destination: "/originals/supplier/" + name + ".webp",
        })),
        { source: "/phone.webp", destination: "/originals/full/phone.webp" },
        {
          source: "/photos/:name(T27-\\d{3}-[a-z0-9-]+-[01]\\.webp)",
          destination: "/originals/full/:name",
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default async function nextConfig(phase) {
  if (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_DEVELOPMENT_SERVER) {
    const { prepareOriginals } = await import("./scripts/originals.mjs");
    await prepareOriginals();
    const { displayPhoto } = await import("./lib/supplierImages.mjs");
    const { readFile, mkdir, writeFile } = await import("node:fs/promises");
    await mkdir("public/originals/supplier", { recursive: true });
    for (const name of smallPhotos) {
      const bytes = await readFile("public/photos/" + name + ".webp");
      await writeFile(
        "public/originals/supplier/" + name + ".webp",
        await displayPhoto(bytes),
      );
    }
  }
  return config;
}
