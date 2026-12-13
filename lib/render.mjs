/** Rendering only. Keeps collect() pure so JSON output stays machine friendly. */
const enableColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (enableColor ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = paint("32");
const yellow = paint("33");
const red = paint("31");
const dim = paint("2");
const bold = paint("1");

const MARK = { ok: green("✓"), warn: yellow("!"), fail: red("✗") };

export function renderText(report) {
  const lines = [];
  lines.push(`${bold("env-doctor")} ${dim(`v${report.version}`)}`);
  lines.push(dim(`${report.platform.os}/${report.platform.arch} · kernel ${report.platform.release} · node ${report.platform.node}`));
  lines.push("");

  const width = Math.max(...report.checks.map((c) => c.title.length), 12);
  for (const c of report.checks) {
    lines.push(`${MARK[c.state] || "?"} ${c.title.padEnd(width)}  ${c.detail}`);
    if (c.hint && c.state !== "ok") lines.push(`  ${dim("→")} ${dim(c.hint)}`);
  }

  lines.push("");
  const { ok, warn, fail } = report.summary;
  lines.push(`${green(`${ok} ok`)} · ${yellow(`${warn} warn`)} · ${red(`${fail} fail`)}`);
  if (fail) lines.push(dim("Fix the ✗ items first; they break installs outright."));
  else if (warn) lines.push(dim("No hard failures. The ! items are the usual cause of slow or hanging installs."));
  else lines.push(dim("Environment looks clean."));
  return lines.join("\n");
}

export function renderJson(report) {
  return JSON.stringify(report, null, 2);
}
