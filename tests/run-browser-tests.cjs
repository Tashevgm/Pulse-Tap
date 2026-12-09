const { execFileSync, spawn } = require("node:child_process");
const { cpSync, mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const origin = "http://127.0.0.1:3123";
const isolatedRoot = mkdtempSync(path.join(tmpdir(), "pulsetap-browser-tests-"));
const isolatedData = path.join(isolatedRoot, "data");
cpSync(path.join(root, "data"), isolatedData, { recursive: true });

const testEnv = {
  ...process.env,
  PULSETAP_DATA_DIR: isolatedData,
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  SUPABASE_SECRET_KEY: "",
  SUPABASE_SERVICE_ROLE_KEY: ""
};

const nextBin = require.resolve("next/dist/bin/next");
const server = spawn(process.execPath, [nextBin, "start", "-p", "3123"], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
  env: testEnv
});

server.stdout.on("data", chunk => process.stdout.write(chunk));
server.stderr.on("data", chunk => process.stderr.write(chunk));

function run(file, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, file)], {
      cwd: root,
      stdio: "inherit",
      env: { ...testEnv, ...env }
    });
    child.on("error", reject);
    child.on("exit", code => code === 0 ? resolve() : reject(new Error(`${file} exited with code ${code}`)));
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Next.js exited with code ${server.exitCode}`);
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`Next.js did not become ready at ${origin}`);
}

function stopServer() {
  if (server.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  } else {
    server.kill("SIGTERM");
  }
}

(async () => {
  try {
    await waitForServer();
    await run("tests/shop-navigation-smoke.cjs", { SHOP_TEST_ORIGIN: origin });
    await run("tests/returns-smoke.cjs", { SHOP_TEST_ORIGIN: origin });
  } finally {
    stopServer();
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
