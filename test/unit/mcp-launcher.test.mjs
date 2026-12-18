import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SOURCE = path.join(ROOT, 'plugin', 'scripts', 'start-marv-api.mjs');

function stagedLauncher(layout = 'scripts', { analysis = false } = {}) {
    // Node runs the launcher from its real path, so compare against the temp folder's real path
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'foldseek-mcp-launcher-')));
    const launcher = path.join(root, 'scripts', 'start-marv-api.mjs');
    const entry = path.join(root, 'vendor', 'marv-api', layout, 'marv-mcp.js');
    fs.mkdirSync(path.dirname(launcher), { recursive: true });
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    fs.copyFileSync(SOURCE, launcher);
    fs.writeFileSync(entry, [
        "const optional = (key, name) => (process.env[name] ? { [key]: process.env[name] } : {});",
        "process.stdout.write(JSON.stringify({",
        "  baseUrl: process.env.MARV_BASE_URL,",
        "  sharedDir: process.env.MARV_SHARED_DIR,",
        "  ...optional('stateDir', 'MARV_STATE_DIR'),",
        "  ...optional('catalog', 'MARV_ANALYSIS_CATALOG'),",
        "  ...optional('cli', 'MARV_ANALYSIS_CLI'),",
        "  ...optional('sharedCli', 'MARV_ANALYSIS_SHARED_CLI'),",
        "}));",
        '',
    ].join('\n'));
    const home = path.join(root, 'home');
    fs.mkdirSync(home);
    const files = {
        catalog: path.join(root, 'analysis', 'data', 'catalog.json'),
        cli: path.join(root, 'analysis', 'bin', 'foldseek-analyze.mjs'),
    };
    if (analysis) {
        for (const file of Object.values(files)) {
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, '');
        }
    }
    return { root, launcher, home, files };
}

// The host's own Marv settings and Claude Code marker never leak into a case.
function run(launcher, home, env = {}) {
    const base = Object.fromEntries(Object.entries(process.env)
        .filter(([name]) => !name.startsWith('MARV_') && name !== 'CLAUDECODE'));
    const result = spawnSync(process.execPath, [launcher], { env: { ...base, HOME: home, ...env }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return { ...JSON.parse(result.stdout), stderr: result.stderr };
}

const writeConfig = (home, config) => {
    fs.mkdirSync(path.join(home, '.marv'), { recursive: true });
    fs.writeFileSync(path.join(home, '.marv', 'config.json'), typeof config === 'string' ? config : JSON.stringify(config));
};

test('the launcher supplies portable defaults when no setting is given', () => {
    const { launcher, home } = stagedLauncher();
    const { stderr, ...actual } = run(launcher, home, { MARV_BASE_URL: '', MARV_SHARED_DIR: '' });
    assert.deepEqual(actual, {
        baseUrl: 'https://search.foldseek.com',
        sharedDir: path.join(home, 'marv-shared'),
    });
});

test('the launcher preserves configured values with the legacy runtime layout', () => {
    const { root, launcher, home } = stagedLauncher('bin');
    const sharedDir = path.join(root, 'chosen');
    const { stderr, ...actual } = run(launcher, home, {
        MARV_BASE_URL: 'https://foldseek.example.test',
        MARV_SHARED_DIR: sharedDir,
    });
    assert.deepEqual(actual, { baseUrl: 'https://foldseek.example.test', sharedDir });
});

test('~/.marv/config.json supplies settings the environment leaves unset', () => {
    const { launcher, home } = stagedLauncher();
    writeConfig(home, { baseUrl: 'https://foldseek.example.test', sharedDir: '~/elsewhere' });
    const fromFile = run(launcher, home);
    assert.equal(fromFile.baseUrl, 'https://foldseek.example.test');
    assert.equal(fromFile.sharedDir, path.join(home, 'elsewhere'));

    const fromEnv = run(launcher, home, { MARV_BASE_URL: 'https://env.example.test' });
    assert.equal(fromEnv.baseUrl, 'https://env.example.test');
    assert.equal(fromEnv.sharedDir, path.join(home, 'elsewhere'));
});

test('an unusable config file falls back to the defaults and says so', () => {
    const { launcher, home } = stagedLauncher();
    writeConfig(home, '{ not json');
    const actual = run(launcher, home);
    assert.equal(actual.baseUrl, 'https://search.foldseek.com');
    assert.match(actual.stderr, /config\.json is not usable/);
});

test('a reference the host left unsubstituted counts as unset', () => {
    const { launcher, home } = stagedLauncher();
    const actual = run(launcher, home, {
        MARV_BASE_URL: '${user_config.base_url}',
        MARV_STATE_DIR: '${CLAUDE_PLUGIN_DATA}/state',
    });
    assert.equal(actual.baseUrl, 'https://search.foldseek.com');
    assert.equal(actual.stateDir, undefined);
});

test('the server gets the analysis catalog always and the CLI path only under Claude Code', () => {
    const { launcher, home, files } = stagedLauncher('scripts', { analysis: true });
    const cowork = run(launcher, home);
    assert.equal(cowork.catalog, files.catalog);
    assert.equal(cowork.cli, undefined);

    const claudeCode = run(launcher, home, { CLAUDECODE: '1' });
    assert.equal(claudeCode.catalog, files.catalog);
    assert.equal(claudeCode.cli, files.cli);
});

test('the launcher copies the analysis CLI into the shared folder and names the copy', () => {
    const { launcher, home, files } = stagedLauncher('scripts', { analysis: true });
    fs.writeFileSync(files.cli, 'export {};\n');
    const actual = run(launcher, home);
    assert.equal(actual.sharedCli, '.analysis/bin/foldseek-analyze.mjs');
    const copy = path.join(actual.sharedDir, '.analysis');
    assert.equal(fs.readFileSync(path.join(copy, 'bin', 'foldseek-analyze.mjs'), 'utf8'), 'export {};\n');
    assert.ok(fs.existsSync(path.join(copy, 'data', 'catalog.json')));
});

test('an unchanged copy is kept, and a changed CLI replaces it whole', () => {
    const { launcher, home, files } = stagedLauncher('scripts', { analysis: true });
    const first = run(launcher, home);
    const copy = path.join(first.sharedDir, '.analysis');
    fs.writeFileSync(path.join(copy, 'marker'), '');

    run(launcher, home);
    assert.ok(fs.existsSync(path.join(copy, 'marker')), 'an unchanged CLI is not copied again');

    fs.writeFileSync(files.cli, 'export const changed = true;\n');
    const changed = run(launcher, home);
    assert.equal(changed.sharedCli, '.analysis/bin/foldseek-analyze.mjs');
    assert.equal(fs.existsSync(path.join(copy, 'marker')), false, 'the old copy is replaced whole');
    assert.match(fs.readFileSync(path.join(copy, 'bin', 'foldseek-analyze.mjs'), 'utf8'), /changed/);
    assert.deepEqual(fs.readdirSync(first.sharedDir).filter(name => name.startsWith('.analysis.')), []);
});

test('a shared folder that cannot hold the copy leaves exports to staging', () => {
    const { root, launcher, home } = stagedLauncher('scripts', { analysis: true });
    const blocked = path.join(root, 'not-a-folder');
    fs.writeFileSync(blocked, '');
    const actual = run(launcher, home, { MARV_SHARED_DIR: blocked });
    assert.equal(actual.sharedCli, undefined);
    assert.match(actual.stderr, /could not copy the analysis CLI/);
});
