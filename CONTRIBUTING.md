# Contributing

Thanks for taking a look. This project is deliberately small so that a contribution
stays possible in one sitting.

## Ground rules

- **Read-only.** A check may inspect the machine but must never write, install, or
  mutate configuration. No check may run `npm install` or edit `~/.npmrc`.
- **No new runtime dependencies.** The whole point is that this runs anywhere.
- **Every check names a fix.** A warning without an actionable hint is a bug.
- **Every check is testable.** Add or extend a case in `test/collect.test.mjs`.

## Adding a check

```js
function myAreaChecks() {
  const out = [];
  out.push(check(
    "area.subject",       // stable id, used by tooling and docs
    "Human readable title",
    "ok" | "warn" | "fail",
    "what was observed",
    "what to do about it"  // required when state is warn or fail
  ));
  return out;
}
```

Then register it in `collect()` and add a test.

## Local workflow

```bash
git clone https://github.com/sd5622/env-doctor.git
cd env-doctor
npm test
node bin/env-doctor.mjs
```

There is no build step.

## Pull requests

- One topic per PR, with a sentence in the description explaining the failure it catches.
- Green CI is required (`npm test` plus a real run of the CLI on Linux and macOS).
- Breaking a public check id is a semver-major change; additive checks are minor.
