import { catalogPhoto, validCatalogPhoto } from "../lib/catalogPhotos";
import { catalog } from "../lib/db";

async function warm() {
  const all = process.argv.includes("--all");
  const files = new Set<string>();
  for (const product of catalog().products) {
    for (const shots of Object.values(product.media)) {
      for (const { src } of all ? shots : shots.slice(0, 1)) {
        if (validCatalogPhoto(src))
          files.add(src.slice("/catalog-images/".length));
      }
    }
  }
  if (!files.size) {
    throw new Error("No catalog photos found. Run npm run seed first.");
  }
  const pending = files.values();
  const failures: string[] = [];
  async function worker() {
    for (const file of pending) {
      if (!(await catalogPhoto(file))) failures.push(file);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  console.log(
    files.size - failures.length,
    "of",
    files.size,
    "catalog photos cached.",
  );
  if (failures.length) {
    console.warn("Uncached photos:", failures.slice(0, 8).join(", "));
    process.exitCode = 1;
  }
}
warm().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
