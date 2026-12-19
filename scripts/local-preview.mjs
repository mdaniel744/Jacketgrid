import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";

const port = Number(process.env.JACKETGRID_PREVIEW_PORT || 4534);
const url = "http://127.0.0.1:" + port + "/";
const checkOnly = process.argv.includes("--check");

function report(message) {
  console.log(message);
  if (process.env.JACKETGRID_PREVIEW_LOG) {
    try {
      appendFileSync(process.env.JACKETGRID_PREVIEW_LOG, message + "\r\n");
    } catch {
      // A locked log must not prevent the browser from opening.
    }
  }
}

function occupied() {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(true));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(false)));
  });
}

async function ready() {
  try {
    const build = readFileSync(
      new URL("../.next-jacketgrid/BUILD_ID", import.meta.url),
      "utf8",
    ).trim();
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return false;
    const html = await response.text();
    return (
      build &&
      html.includes(build) &&
      html.includes('name="application-name"') &&
      html.includes("JacketGrid")
    );
  } catch {
    return false;
  }
}

const deadline = Date.now() + (checkOnly ? 0 : 45000);
do {
  if (await ready()) {
    report("JacketGrid is ready at " + url);
    if (process.platform === "win32" && process.env.TURN_OPEN_BROWSER !== "0") {
      const opener = spawn("explorer.exe", [url], {
        windowsHide: true,
        stdio: "ignore",
      });
      opener.on("error", () =>
        console.log("Open " + url + " in your browser."),
      );
      opener.unref();
    }
    break;
  }
  if (Date.now() >= deadline) {
    if (checkOnly && (await occupied())) {
      report("Port " + port + " is busy or serving a different build.");
      process.exitCode = 2;
      break;
    }
    if (!checkOnly)
      report("Could not confirm the JacketGrid homepage at " + url);
    process.exitCode = 1;
    break;
  }
  await wait(600);
} while (true);
