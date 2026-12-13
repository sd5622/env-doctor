#!/usr/bin/env node
import { collect } from "../lib/collect.mjs";
import { renderText, renderJson } from "../lib/render.mjs";

const argv = process.argv.slice(2);
const flags = new Set(argv);
const json = flags.has("--json") || flags.has("--format=json");
const strict = flags.has("--strict");

if (flags.has("--help") || flags.has("-h")) {
  console.log(`env-doctor — find out why your Node dev environment misbehaves

Usage
  env-doctor                human readable report
  env-doctor --json         machine readable report (for CI)
  env-doctor --strict       exit 1 when any check warns or fails
  env-doctor --help         this text

Exit codes
  0  no failures
  1  a check failed, or --strict and something warned
`);
  process.exit(0);
}

const report = collect();
console.log(json ? renderJson(report) : renderText(report));

const failed = report.summary.fail > 0;
const warned = report.summary.warn > 0;
process.exit(failed || (strict && warned) ? 1 : 0);
