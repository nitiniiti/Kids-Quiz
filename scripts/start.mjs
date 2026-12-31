// Starts the production server. Hosting services such as Render choose the port and pass it in the
// PORT variable. On your own PC it falls back to 4100.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = process.env.PORT || "4100";
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");

const child = spawn(process.execPath, [next, "start", "-H", "0.0.0.0", "-p", port], { cwd: root, stdio: "inherit" });

// Pass stop signals on so the host can shut the app down cleanly.
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
