import { spawn } from "node:child_process";

const bunExe = process.execPath;

const apiProc = spawn(bunExe, ["--env-file=.env", "server.ts"], {
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: "8080",
    API_ONLY: "1",
  },
});

const viteProc = spawn(bunExe, ["./node_modules/vite/bin/vite.js", "--port", "3000"], {
  stdio: "inherit",
  env: {
    ...process.env,
  },
});

function shutdown(code = 0) {
  try {
    apiProc.kill();
  } catch {
    // ignore
  }
  try {
    viteProc.kill();
  } catch {
    // ignore
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

apiProc.on("exit", (code) => {
  if (code !== null && code !== 0) shutdown(code);
});

viteProc.on("exit", (code) => {
  shutdown(code ?? 0);
});
