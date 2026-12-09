import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SUBCOMMANDS } from '../../plugin/analysis/src/cli/registry.mjs';
import { GUIDE, buildCatalog, CATALOG_SCHEMA } from '../../plugin/analysis/src/cli/guide.mjs';
import { acceptedFlags } from '../../plugin/analysis/src/cli/run.mjs';
import { freshOutput, sharedRootOf } from '../../plugin/analysis/src/cli/destination.mjs';
import { CATALOG_PATH, catalogText } from '../../tools/build-analysis-catalog.mjs';
import { tmp } from '../support/temp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
const CLI = path.join(ROOT, 'plugin', 'analysis', 'bin', 'foldseek-analyze.mjs');
const TOOLS = new Set(['foldseek', 'multimer', 'folddisco', 'foldmason']);

const invoke = args => {
    const done = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
    return { status: done.status, stdout: done.stdout.trim(), stderr: done.stderr.trim() };
};

test('the guide describes every subcommand and only real flags, roles and skills', () => {
    assert.deepEqual(Object.keys(GUIDE).sort(), Object.keys(SUBCOMMANDS).sort());
    for (const entry of buildCatalog().subcommands) {
        const spec = SUBCOMMANDS[entry.name];
        assert.ok(entry.summary.length > 0 && entry.summary.length <= 80, `${entry.name}: summary`);
        for (const flag of entry.needs) {
            assert.ok(acceptedFlags(spec).includes(flag.slice(2)), `${entry.name}: ${flag} is not accepted`);
        }
        for (const role of entry.roles) assert.ok(spec.roles.includes(role), `${entry.name}: role ${role}`);
        for (const tool of entry.tools) assert.ok(TOOLS.has(tool), `${entry.name}: tool ${tool}`);
        assert.ok(fs.existsSync(path.join(ROOT, 'plugin', 'skills', entry.skill, 'SKILL.md')), `${entry.name}: skill`);
    }
});

test('every result tool has a subcommand to start from without extra flags', () => {
    const catalog = buildCatalog();
    assert.equal(catalog.schema, CATALOG_SCHEMA);
    for (const tool of TOOLS) {
        assert.ok(catalog.subcommands.some(entry => entry.tools.includes(tool) && entry.needs.length === 0), tool);
    }
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', catalog.cli)));
});

test('the shipped catalog is the one the guide builds', () => {
    assert.equal(fs.readFileSync(CATALOG_PATH, 'utf8'), catalogText());
});

test('the usage lists each subcommand with its summary', () => {
    const done = invoke([]);
    assert.equal(done.status, 2);
    const { subcommands } = JSON.parse(done.stderr).usage.detail;
    assert.deepEqual(Object.keys(subcommands).sort(), Object.keys(SUBCOMMANDS).sort());
    assert.equal(subcommands['msa/author-numbering'], GUIDE['msa/author-numbering'].summary);
});

test('an export under <shared>/exports/ needs no --shared-root, and no --out', () => {
    const shared = tmp('shared-');
    const artifact = path.join(shared, 'exports', 'a'.repeat(64));
    fs.mkdirSync(artifact, { recursive: true });
    assert.equal(sharedRootOf(artifact), shared);
    assert.equal(sharedRootOf(shared), null);

    // The shared root is accepted; the run stops only at the unfinished artifact.
    const done = invoke(['msa', 'qc', '--artifact-root', artifact]);
    assert.equal(done.status, 1);
    assert.equal(JSON.parse(done.stderr).error.code, 'ARTIFACT_NOT_READY');

    const out = freshOutput('msa/qc');
    assert.ok(path.basename(out).startsWith('foldseek-analyze-msa-qc-'));
    assert.equal(fs.existsSync(out), false);
});
