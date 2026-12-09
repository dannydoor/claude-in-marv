#!/usr/bin/env node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.MARV_BASE_URL ||= 'https://search.foldseek.com';
process.env.MARV_SHARED_DIR ||= path.join(os.homedir(), 'marv-shared');

// The server suggests the plugin's analysis subcommands, runnable at this path, for each export.
const catalog = new URL('../analysis/data/catalog.json', import.meta.url);
const cli = new URL('../analysis/bin/foldseek-analyze.mjs', import.meta.url);
if (fs.existsSync(catalog) && fs.existsSync(cli)) {
    process.env.MARV_ANALYSIS_CATALOG ||= fileURLToPath(catalog);
    process.env.MARV_ANALYSIS_CLI ||= fileURLToPath(cli);
}

const entries = [
    new URL('../vendor/marv-api/scripts/marv-mcp.js', import.meta.url),
    new URL('../vendor/marv-api/bin/marv-mcp.js', import.meta.url),
];
const entry = entries.find(candidate => fs.existsSync(candidate));
if (!entry) throw new Error('the bundled Marv API runtime entry point is missing');
await import(entry.href);
