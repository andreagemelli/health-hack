#!/usr/bin/env node
// Runtime seed script: reads local wearable dataset files (.json / .csv) from a laptop and POSTs them
// to the running server's /api/seed/synthetic endpoint so Synthetic Heroes are driven by real wearable profiles
// without ever committing licensed data to git or baking it into a Docker image.
//
// Usage:
//   node scripts/seed-wearables.mjs <path-to-dir-or-file> [server-url] [seed-token]
// The server must have SEED_TOKEN set (the endpoint refuses with 503 otherwise) and the same token passed here.
// Example:
//   node scripts/seed-wearables.mjs context/data/thryve https://your-app.rustrocks.me $SEED_TOKEN
import fs from 'node:fs';
import path from 'node:path';
import { parseWearableProfiles } from '../server/synthetic.js';

const targetPath = process.argv[2];
const serverUrl = (process.argv[3] || process.env.SERVER_URL || 'http://localhost:8080').replace(/\/$/, '');
const token = process.argv[4] || process.env.SEED_TOKEN || '';

if (!targetPath) {
  console.error('Usage: node scripts/seed-wearables.mjs <path-to-dir-or-file> [server-url] [seed-token]');
  process.exit(1);
}

if (!fs.existsSync(targetPath)) {
  console.error(`Path not found: ${targetPath}`);
  process.exit(1);
}

const stat = fs.statSync(targetPath);
const files = stat.isDirectory()
  ? fs.readdirSync(targetPath).filter((f) => /\.(json|csv)$/i.test(f)).sort().map((f) => path.join(targetPath, f))
  : [targetPath];

const profiles = [];
for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  profiles.push(...parseWearableProfiles(raw));
}

if (profiles.length === 0) {
  console.error('No wearable profiles could be parsed from', targetPath);
  process.exit(1);
}

const headers = { 'Content-Type': 'application/json' };
if (token) headers.Authorization = `Bearer ${token}`;

const res = await fetch(`${serverUrl}/api/seed/synthetic`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ profiles }),
});

const data = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`Seed failed (${res.status}):`, data.error || res.statusText);
  process.exit(1);
}

console.log(`Seeded ${data.count} Synthetic Heroes onto ${serverUrl} (source: ${data.source}):`);
for (const h of data.heroes || []) {
  console.log(`  - ${h.name} (Lv ${h.level} ${h.heroClass} · Quest: ${h.quest} · ${h.steps} steps · zone: ${h.homeZone})`);
}
