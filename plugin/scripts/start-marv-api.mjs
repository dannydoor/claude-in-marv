#!/usr/bin/env node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Settings come from the environment, then .marv/config.json in the home folder, then the defaults.
// A host without plugin settings passes a reference such as ${CLAUDE_PLUGIN_DATA} through unsubstituted.
const unset = value => !value || value.includes('${');
const expandHome = value => (/^~[\\/]/.test(value) ? path.join(os.homedir(), value.slice(2)) : value);

function readConfig() {
    const file = path.join(os.homedir(), '.marv', 'config.json');
    if (!fs.existsSync(file)) return {};
    try {
        const config = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (config === null || typeof config !== 'object' || Array.isArray(config)) {
            throw new Error('not a JSON object');
        }
        return config;
    } catch (err) {
        process.stderr.write(`marv-api: ${file} is not usable (${err.message}); using the defaults\n`);
        return {};
    }
}

const config = readConfig();
for (const [name, configured, fallback] of [
    ['MARV_BASE_URL', config.baseUrl, 'https://search.foldseek.com'],
    ['MARV_SHARED_DIR', config.sharedDir, path.join(os.homedir(), 'marv-shared')],
    ['MARV_STATE_DIR', undefined, undefined],
]) {
    if (!unset(process.env[name])) continue;
    const value = typeof configured === 'string' && configured ? expandHome(configured) : fallback;
    if (value) process.env[name] = value;
    else delete process.env[name];
}

// The server suggests the plugin's analysis subcommands for each export. Only Claude Code runs those
// commands on this machine, so only there does the server get the CLI's path.
const catalog = new URL('../analysis/data/catalog.json', import.meta.url);
const cli = new URL('../analysis/bin/foldseek-analyze.mjs', import.meta.url);
if (fs.existsSync(catalog)) process.env.MARV_ANALYSIS_CATALOG ||= fileURLToPath(catalog);
if (process.env.CLAUDECODE === '1' && fs.existsSync(cli)) {
    process.env.MARV_ANALYSIS_CLI ||= fileURLToPath(cli);
}

const entries = [
    new URL('../vendor/marv-api/scripts/marv-mcp.js', import.meta.url),
    new URL('../vendor/marv-api/bin/marv-mcp.js', import.meta.url),
];
const entry = entries.find(candidate => fs.existsSync(candidate));
if (!entry) throw new Error('the bundled Marv API runtime entry point is missing');
await import(entry.href);
