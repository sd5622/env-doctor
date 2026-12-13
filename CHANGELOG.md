# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-14

### Added
- `env-doctor` CLI with `--json`, `--strict`, `--help`.
- Runtime checks: Node.js, npm, pnpm.
- Registry checks: effective registry, China-mirror detection, drifted scoped registries.
- Proxy checks: environment variables and npm-level proxy config.
- PATH checks: node/npm prefix coherence, global install target writability.
- Disk check: free space at the current working directory.
- Sandbox checks: bubblewrap backend and Landlock LSM availability (Linux).
- Platform detection: container, proot, Termux.
- Zero runtime dependencies; read-only by design.
