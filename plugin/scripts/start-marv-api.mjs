#!/usr/bin/env node

import crypto from 'node:crypto';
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

// A copy of the analysis CLI in the shared folder lets a shell that mounts that folder, as Cowork's does,
// run the analyses on exports where they are. The copy is replaced whole when the plugin's CLI changes.
const COPY = '.analysis';
const COPY_CLI = `${COPY}/bin/foldseek-analyze.mjs`;

function filesUnder(dir, prefix = '') {
    return fs.readdirSync(dir, { withFileTypes: true })
        .filter(entry => !entry.name.startsWith('.'))
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        .flatMap(entry => {
            const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
            if (entry.isDirectory()) return filesUnder(path.join(dir, entry.name), relative);
            return entry.isFile() ? [relative] : [];
        });
}

function copyAnalysis(sharedDir) {
    const source = fileURLToPath(new URL('../analysis', import.meta.url));
    if (!sharedDir || !fs.existsSync(path.join(source, 'bin', 'foldseek-analyze.mjs'))) return false;
    const target = path.join(sharedDir, COPY);
    try {
        const files = filesUnder(source);
        const hash = crypto.createHash('sha256');
        for (const file of files) hash.update(`${file}\0`).update(fs.readFileSync(path.join(source, file))).update('\0');
        const stamp = hash.digest('hex');
        const stampFile = path.join(target, '.stamp');
        if (fs.existsSync(stampFile) && fs.readFileSync(stampFile, 'utf8') === stamp) return true;

        const suffix = `${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
        const fresh = path.join(sharedDir, `${COPY}.new-${suffix}`);
        const stale = path.join(sharedDir, `${COPY}.old-${suffix}`);
        for (const file of files) {
            fs.mkdirSync(path.dirname(path.join(fresh, file)), { recursive: true });
            fs.copyFileSync(path.join(source, file), path.join(fresh, file));
        }
        fs.writeFileSync(path.join(fresh, '.stamp'), stamp);
        if (fs.existsSync(target)) fs.renameSync(target, stale);
        try {
            fs.renameSync(fresh, target);
        } catch (err) {
            // Another server may have put its copy in place first.
            fs.rmSync(fresh, { recursive: true, force: true });
            if (!fs.existsSync(target)) throw err;
        }
        fs.rmSync(stale, { recursive: true, force: true });
        return true;
    } catch (err) {
        process.stderr.write(`marv-api: could not copy the analysis CLI to ${target} (${err.message}); ` +
            'exports will be staged instead\n');
        return false;
    }
}

if (copyAnalysis(process.env.MARV_SHARED_DIR)) process.env.MARV_ANALYSIS_SHARED_CLI ||= COPY_CLI;

const entries = [
    new URL('../vendor/marv-api/scripts/marv-mcp.js', import.meta.url),
    new URL('../vendor/marv-api/bin/marv-mcp.js', import.meta.url),
];
const entry = entries.find(candidate => fs.existsSync(candidate));
if (!entry) throw new Error('the bundled Marv API runtime entry point is missing');
await import(entry.href);
