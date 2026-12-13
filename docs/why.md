# The failure catalogue

Each `env-doctor` check exists because of a specific, recurring, hard-to-diagnose failure.
This is the list of them, kept honest and specific.

## Registry drift

Symptom: `npm i some-package` fails with `E404` while the package clearly exists.

Cause: a scoped registry (`@mycompany:registry=`) pointing at an internal host that no
longer resolves, or a China mirror that has not synced the latest version. npm reports
the scope-level failure with the same generic message as a typo in the package name.

Fix: `npm config list` to see the effective map; override per-command with `--registry`.

## Proxy that outlives the shell

Symptom: installs hang for minutes then time out, but `curl` works.

Cause: `npm config set proxy` persists in `~/.npmrc` long after the proxy process died.
The environment variable and the npm-level config disagree, and npm wins silently.

Fix: `npm config delete proxy && npm config delete https-proxy`.

## Split Node installs

Symptom: `npm i -g some-cli` says success, then `some-cli: command not found`.

Cause: two Node installations, and the global prefix belongs to the one that is not first
on `PATH`. The install worked; the binary is somewhere the shell never looks.

Fix: make `node` and `npm` resolve from the same prefix, or use a user-level prefix.

## Non-writable global prefix

Symptom: `EACCES` on global installs only.

Cause: the global prefix is owned by root (common with distro-packaged Node). Every other
operation works, which makes the failure look like a permissions problem in the project.

Fix: set a user prefix (`npm config set prefix ~/.local`) or use pnpm.

## Missing sandbox backend

Symptom: agent tooling or a test harness refuses to run with
"requested sandbox mode is not usable on this host; refusing to run unconfined".

Cause: no `bubblewrap` binary and no Landlock in the kernel LSM list. The caller asked for
confinement, the host cannot provide it, and the tool correctly refuses rather than
running with full access.

Fix: `apt install bubblewrap`, or run the process in a mode that does not request confinement.

## Disk pressure

Symptom: install fails midway with `ENOSPC` or a truncated `node_modules`.

Cause: a package store update plus a temp copy during install needs roughly double the
package size. Under 500 MB free this fails unpredictably.

Fix: clear the store cache (`npm cache clean --force`, `pnpm store prune`).
