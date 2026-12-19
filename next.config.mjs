export default {
  distDir: ".next-jacketgrid",
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["drizzle-orm", "sharp", "bcryptjs"],
  experimental: { cpus: 3 },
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
