#!/usr/bin/env node
// Checks links from the FAQ content file (src/content.txt by default).
//
// URLs inside fenced code blocks (```...```) and inline code spans (`...`) are ignored.
// Exit code is 1 if any link is dead: 4xx (except access-restricted 401/403/405/429/451),
// 5xx after a retry, or a network/DNS/timeout failure after a retry.
// 401/403/405/429/451 are reported as WARN: such sites block bots or rate-limit requests,
// so they are alive but cannot be verified automatically.
//
// Usage: node scripts/check-links.mjs [path-to-content.txt]

import { readFileSync } from "node:fs";

const TIMEOUT_MS = 20000;
const CONCURRENCY = 8;
const RETRIES = 1;

const BLOCKED_STATUSES = new Set([401, 403, 405, 429, 451, 999]);
const DEAD_STATUSES = new Set([404, 410]);

const contentPath = process.argv[2] ?? "src/content.txt";

function stripCode(text) {
  const lines = text.split(/\r?\n/);
  let inFence = false;
  return lines
    .map((line) => {
      if (line.trim().startsWith("```")) {
        inFence = !inFence;
        return "";
      }
      if (inFence) return "";
      return line.replace(/`[^`]*`/g, "");
    })
    .join("\n");
}

function trimUrl(url) {
  let u = url;
  while (u.length > 0 && ".,;:".includes(u[u.length - 1])) u = u.slice(0, -1);
  while (u.endsWith(")") && (u.match(/\)/g)?.length ?? 0) > (u.match(/\(/g)?.length ?? 0)) {
    u = u.slice(0, -1);
  }
  return u;
}

function extractUrls(text) {
  const found = new Set();
  const re = /https?:\/\/[^\s<>"'|]+/g;
  for (const match of stripCode(text).matchAll(re)) {
    found.add(trimUrl(match[0]));
  }
  return [...found].sort();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function checkOnce(url) {
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.8",
    },
  });
  // The body is not needed; cancel it to free the connection.
  await response.body?.cancel().catch(() => {});
  return { status: response.status, finalUrl: response.url };
}

async function checkUrl(url) {
  let last = { status: 0, error: "" };
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const result = await checkOnce(url);
      if (result.status < 500 || attempt === RETRIES) return { ...result, ok: true };
      last = { ...result, error: `HTTP ${result.status}` };
    } catch (error) {
      const cause = error?.cause?.code ?? error?.cause?.message ?? "";
      last = { status: 0, error: [error?.name, error?.message, cause].filter(Boolean).join(": ") };
    }
    await sleep(2000);
  }
  return { ...last, ok: false, finalUrl: "" };
}

function classify(result) {
  if (!result.ok || result.status === 0) return "DEAD";
  if (result.status < 400) return "OK";
  if (BLOCKED_STATUSES.has(result.status)) return "WARN";
  if (DEAD_STATUSES.has(result.status)) return "DEAD";
  if (result.status >= 500) return "DEAD";
  return "DEAD";
}

async function main() {
  const text = readFileSync(contentPath, "utf8");
  const urls = extractUrls(text);
  console.log(`Checking ${urls.length} unique URLs from ${contentPath}`);

  const results = new Array(urls.length);
  let next = 0;
  async function worker() {
    while (next < urls.length) {
      const index = next++;
      results[index] = { url: urls[index], ...(await checkUrl(urls[index])) };
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker));

  const counts = { OK: 0, WARN: 0, DEAD: 0 };
  for (const result of results) {
    const verdict = classify(result);
    counts[verdict]++;
    if (verdict === "OK") continue;
    const details = result.ok ? `HTTP ${result.status}` : result.error;
    const suffix = verdict === "WARN" ? " (access restricted, treated as alive)" : "";
    console.log(`${verdict} ${details} ${result.url}${suffix}`);
  }

  console.log(`Summary: OK=${counts.OK} WARN=${counts.WARN} DEAD=${counts.DEAD}`);
  if (counts.DEAD > 0) {
    console.error(`Found ${counts.DEAD} dead link(s). Fix or remove them in ${contentPath}.`);
    process.exit(1);
  }
}

await main();
