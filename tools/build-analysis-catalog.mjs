#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from '../plugin/analysis/src/cli/guide.mjs';

const script = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(script), '..');
export const CATALOG_PATH = path.join(root, 'plugin', 'analysis', 'data', 'catalog.json');

export const catalogText = () => `${JSON.stringify(buildCatalog(), null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === script) {
    const text = catalogText();
    const count = buildCatalog().subcommands.length;
    if (process.argv.includes('--check')) {
        const current = fs.existsSync(CATALOG_PATH) ? fs.readFileSync(CATALOG_PATH, 'utf8') : null;
        if (current !== text) {
            console.error('plugin/analysis/data/catalog.json differs from the CLI guide; run npm run build:catalog');
            process.exit(1);
        }
        console.log(`analysis catalog lists ${count} subcommands and matches the CLI guide`);
    } else {
        fs.writeFileSync(CATALOG_PATH, text);
        console.log(`wrote plugin/analysis/data/catalog.json with ${count} subcommands`);
    }
}
