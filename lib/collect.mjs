/**
 * Collect environment facts. Pure reads: no network unless net tests are enabled,
 * no writes anywhere, no config mutation. Safe to run in CI.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const VERSION = "0.1.0";

const WIN = process.platform === "win32";

function run(cmd, args = [], timeout = 4000) {
  try {
    // Windows resolves npm/pnpm through .cmd shims, which execFile cannot spawn
    // without a shell. POSIX stays shell-free so arguments are never re-parsed.
    const out = execFileSync(cmd, args, {
      encoding: "utf8",
      timeout,
      stdio: ["ignore", "pipe", "ignore"],
      env: { ...process.env, NO_COLOR: "1" },
      shell: WIN,
      windowsHide: true,
    });
    return { ok: true, out: out.trim() };
  } catch (error) {
    return { ok: false, out: "", err: String(error?.code || error?.message || "failed") };
  }
}

function has(bin) {
  const r = WIN ? run("where", [bin]) : run("sh", ["-c", `command -v ${bin} 2>/dev/null`]);
  if (!r.ok || !r.out) return "";
  return r.out.split(/\r?\n/)[0].trim();
}

function major(v) {
  const m = /^v?(\d+)/.exec(String(v || ""));
  return m ? Number(m[1]) : 0;
}

function check(id, title, state, detail, hint = "") {
  return { id, title, state, detail, hint };
}

function runtimeChecks() {
  const out = [];
  const node = process.version;
  out.push(
    major(node) >= 18
      ? check("node.version", "Node.js version", "ok", `${node} (>=18 required)`)
      : check("node.version", "Node.js version", "fail", `${node} is too old`, "Install Node 18 or newer (nvm install --lts)")
  );

  const npm = run("npm", ["-v"]);
  out.push(
    npm.ok
      ? check("npm.version", "npm version", "ok", `npm ${npm.out}`)
      : check("npm.version", "npm version", "fail", "npm not found on PATH", "Reinstall Node.js; npm ships with it")
  );

  const pnpm = run("pnpm", ["-v"]);
  if (pnpm.ok) out.push(check("pnpm.version", "pnpm version", "ok", `pnpm ${pnpm.out}`));

  return out;
}

function registryChecks() {
  const out = [];
  const reg = run("npm", ["config", "get", "registry"]);
  const value = reg.ok ? reg.out : "";

  if (!value || value === "undefined") {
    out.push(check("registry.effective", "Effective npm registry", "fail", "not set", "npm config set registry https://registry.npmjs.org/"));
  } else if (value.includes("npmmirror") || value.includes("taobao")) {
    out.push(
      check("registry.effective", "Effective npm registry", "warn", `${value} (China mirror)`,
        "Mirror is fine for installs but may lag or miss versions. Use `--registry https://registry.npmjs.org` when a package 404s.")
    );
  } else {
    out.push(check("registry.effective", "Effective npm registry", "ok", value));
  }

  const scoped = run("npm", ["config", "list", "--json"]);
  let map = {};
  try { map = JSON.parse(scoped.out || "{}"); } catch { /* node_modules-less environments */ }
  const drifted = Object.keys(map)
    .filter((k) => k.startsWith("@") && k.endsWith(":registry"))
    .map((k) => `${k}=${map[k]}`);
  if (drifted.length) {
    out.push(check("registry.scoped", "Scoped registries", "warn", drifted.join(", "),
      "Scopes pointing at a dead internal registry are a common cause of E404 on install"));
  }

  return out;
}

function proxyChecks() {
  const out = [];
  const env = process.env;
  const pairs = ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY"]
    .map((k) => [k, env[k] || env[k.toLowerCase()]])
    .filter(([, v]) => v);

  if (pairs.length) {
    out.push(check("proxy.env", "Proxy environment", "warn", pairs.map(([k, v]) => `${k}=${v}`).join(" "),
      "Proxy vars affect npm, node fetch and git differently. Run `npm config delete proxy` if installs hang."));
  } else {
    out.push(check("proxy.env", "Proxy environment", "ok", "no proxy variables set"));
  }

  const np = run("npm", ["config", "get", "proxy"]);
  const nps = run("npm", ["config", "get", "https-proxy"]);
  const configured = [np.out, nps.out].filter((v) => v && v !== "null" && v !== "undefined");
  if (configured.length) {
    out.push(check("proxy.npm", "npm proxy config", "warn", configured.join(" "),
      "npm-level proxies outlive the shell; clear with `npm config delete proxy && npm config delete https-proxy`"));
  }
  return out;
}

function pathChecks() {
  const out = [];
  const nodeBin = has("node");
  const npmBin = has("npm");

  if (nodeBin && npmBin) {
    const nodeDir = path.dirname(fs.realpathSync(nodeBin));
    const npmReal = fs.realpathSync(npmBin);
    // npm ships as <prefix>/lib/node_modules/npm/..., so its realpath lives under the
    // node prefix rather than next to the node binary. Same install => same prefix.
    const sharedPrefix = npmReal.startsWith(path.dirname(nodeDir) + path.sep)
      || npmReal.startsWith(nodeDir + path.sep);
    if (sharedPrefix) {
      out.push(check("path.coherent", "node and npm prefix", "ok", path.dirname(nodeDir)));
    } else {
      out.push(check("path.coherent", "node and npm prefix", "fail", `node=${nodeDir} npm=${path.dirname(npmReal)}`,
        "Mixed installs: global packages land somewhere node cannot see. Fix PATH order or reinstall one manager."));
    }
  } else {
    out.push(check("path.coherent", "node and npm prefix", "fail", "node or npm missing from PATH",
      "Ensure the Node bin directory is first on PATH"));
  }

  const prefix = run("npm", ["prefix", "-g"]);
  if (prefix.ok) {
    const writable = (() => {
      try { fs.accessSync(prefix.out, fs.constants.W_OK); return true; } catch { return false; }
    })();
    out.push(
      writable
        ? check("path.global-writable", "Global install target", "ok", prefix.out)
        : check("path.global-writable", "Global install target", "warn", `${prefix.out} (not writable)`,
            "EACCES on `npm i -g` comes from here. Prefer a user prefix or pnpm.")
    );
  }
  return out;
}

function diskCheck() {
  try {
    const s = fs.statfsSync(process.cwd());
    const freeGb = (s.bavail * s.bsize) / 1024 ** 3;
    const state = freeGb < 0.3 ? "fail" : freeGb < 2 ? "warn" : "ok";
    return [check("disk.free", "Free space at cwd", state, `${freeGb.toFixed(1)} GB available`,
      state === "ok" ? "" : "npm needs room for the store plus a temp copy during install")];
  } catch {
    return [check("disk.free", "Free space at cwd", "warn", "statfs unavailable on this platform")];
  }
}

function sandboxChecks() {
  const out = [];
  if (process.platform !== "linux") return out;

  let kernel = "";
  try { kernel = os.release(); } catch { /* ignore */ }
  const landlockKernel = major(kernel) > 5 || (major(kernel) === 5 && Number((kernel.split(".")[1] || "0")) >= 13);

  const bwrap = has("bwrap");
  out.push(
    bwrap
      ? check("sandbox.bubblewrap", "bubblewrap backend", "ok", bwrap)
      : check("sandbox.bubblewrap", "bubblewrap backend", "warn", "not installed",
          "Agents and test harnesses that request a write-restricted sandbox fail without it: `apt install bubblewrap`")
  );

  let lsm = "";
  try { lsm = fs.readFileSync("/sys/kernel/security/lsm", "utf8").trim(); } catch { /* not readable */ }
  const landlockOn = lsm.includes("landlock");
  out.push(
    landlockOn
      ? check("sandbox.landlock", "Landlock LSM", "ok", lsm)
      : check("sandbox.landlock", "Landlock LSM", landlockKernel ? "warn" : "warn",
          landlockKernel ? `kernel ${kernel}, not enabled in LSM list` : `kernel ${kernel} (< 5.13)`,
          "Without bubblewrap or Landlock, sandboxed tooling cannot confine commands and will refuse to run unconfined")
  );

  return out;
}

function containerCheck() {
  const markers = [];
  if (process.env.TERMUX_VERSION) markers.push(`TERMUX_VERSION=${process.env.TERMUX_VERSION}`);
  if (fs.existsSync("/data/data/com.termux")) markers.push("/data/data/com.termux");
  try {
    const cmd1 = fs.readFileSync("/proc/1/cmdline", "utf8").replace(/\0/g, " ").trim();
    if (cmd1.includes("proot")) markers.push(`pid1: ${cmd1.slice(0, 80)}`);
  } catch { /* ignore */ }
  if (fs.existsSync("/.dockerenv")) markers.push("/.dockerenv");

  if (!markers.length) return [];
  return [check("platform.container", "Container / userspace emulation", "warn", markers.join(" | "),
    "Sandbox backends and some syscalls behave differently here; expect sandboxed tooling to need a full-access mode")];
}

export function collect() {
  const checks = [
    ...runtimeChecks(),
    ...registryChecks(),
    ...proxyChecks(),
    ...pathChecks(),
    ...diskCheck(),
    ...sandboxChecks(),
    ...containerCheck(),
  ];

  return {
    tool: "env-doctor",
    version: VERSION,
    generatedAt: new Date().toISOString(),
    platform: { os: process.platform, arch: process.arch, release: os.release(), node: process.version },
    checks,
    summary: {
      ok: checks.filter((c) => c.state === "ok").length,
      warn: checks.filter((c) => c.state === "warn").length,
      fail: checks.filter((c) => c.state === "fail").length,
    },
  };
}

export { VERSION };
