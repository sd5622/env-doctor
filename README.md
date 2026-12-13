# env-doctor

> Find out why your Node.js environment misbehaves — in one command, with copy-paste fixes.

[![CI](https://github.com/sd5622/env-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/sd5622/env-doctor/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@jsuddyd/env-doctor.svg)](https://www.npmjs.com/package/@jsuddyd/env-doctor)
[![license](https://img.shields.io/npm/l/@jsuddyd/env-doctor.svg)](./LICENSE)

`env-doctor` is a zero-dependency diagnostic for the environment problems that waste
the most time and produce the least useful error messages:

- `npm i` hangs forever → a stale proxy or a scoped registry pointing at a dead host
- `EACCES` on `npm i -g` → global prefix owned by root
- global CLI "not found" after install → two Node installs fighting over `PATH`
- sandboxed tooling refuses to run → no `bubblewrap`, no Landlock
- package mysteriously 404s → mirror lag behind the real registry

It only reads. Nothing is installed, written, or reconfigured.

## Install

```bash
npm i -g @jsuddyd/env-doctor
```

Or run without installing:

```bash
npx @jsuddyd/env-doctor
```

## Usage

```bash
env-doctor            # human readable
env-doctor --json     # machine readable, for CI
env-doctor --strict   # exit 1 when anything warns
```

Exit codes: `0` clean or warnings only, `1` a check failed (or `--strict` with warnings).

## What it checks

| Area | Checks |
| --- | --- |
| Runtime | Node version, npm version, pnpm version if present |
| Registry | effective registry, China-mirror detection, drifted scoped registries |
| Proxy | proxy environment variables, npm-level proxy config |
| PATH | node/npm prefix coherence, whether the global prefix is writable |
| Disk | free space at the working directory |
| Sandbox | bubblewrap backend, Landlock LSM availability |
| Platform | container / proot / Termux detection |

## Example

```
env-doctor v0.1.0
linux/arm64 · kernel 6.12.81 · node v24.22.1

✓ Node.js version         v24.22.1 (>=18 required)
✓ npm version             npm 11.19.1
! Effective npm registry  https://registry.npmmirror.com (China mirror)
  → Mirror is fine for installs but may lag or miss versions.
✓ Proxy environment       no proxy variables set
✓ node and npm prefix     /opt/node
✓ Global install target   /usr/local
✓ Free space at cwd       34.5 GB available
! bubblewrap backend      not installed
  → Agents and test harnesses that request a write-restricted sandbox fail without it
7 ok · 2 warn · 0 fail
```

## Use it in CI

```yaml
- name: Environment sanity
  run: npx @jsuddyd/env-doctor --strict
```

## Why it exists

Most of these failures are invisible: the tool prints a generic error, the real cause is
three layers down in a config file the user forgot about. `env-doctor` checks the whole
chain at once and names the fix. See [docs/why.md](docs/why.md) for the failure catalogue.

## Platform support

Linux, macOS and Windows for the runtime/registry/proxy/PATH/disk checks.
The sandbox checks are Linux-only by design (they report `bubblewrap` and Landlock).
Android via Termux/proot is detected and reported as a distinct environment.

## Contributing

Issues and PRs are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). A new check is
usually ~20 lines: one `check(id, title, state, detail, hint)` call.

## License

MIT
