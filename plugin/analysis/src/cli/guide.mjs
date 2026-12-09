// What each subcommand is for: listed in the CLI usage and shipped as the analysis catalog that
// the Marv API server reads to suggest analyses for an export.

import { ROLE_RULES } from '../io/roles.mjs';
import { SUBCOMMANDS } from './registry.mjs';

export const CATALOG_SCHEMA = 'marv-api/analysis-catalog@1';
export const PLUGIN_NAME = 'claude-in-marv';
export const CLI_PATH = 'analysis/bin/foldseek-analyze.mjs';
export const INVOCATION = 'node {cli} {group} {subcommand} --artifact-root {artifact}';

const SEARCH = Object.freeze(['foldseek', 'multimer']);
const MOTIF = Object.freeze(['folddisco']);
const ALIGNMENT = Object.freeze(['foldmason']);

// In listing order; the first entry without `needs` for a tool is the one to start from.
export const GUIDE = Object.freeze({
    'hit/table': { summary: 'top hits per database, with their descriptions', skill: 'foldseek-hit-analysis', tools: SEARCH },
    'hit/survey': { summary: 'how the hits spread across databases', skill: 'foldseek-hit-analysis', tools: SEARCH },
    'hit/coverage': { summary: 'which query residues the hits cover', skill: 'foldseek-hit-analysis', tools: SEARCH },
    'hit/member-selection': { summary: 'candidate members for a FoldMason alignment', skill: 'foldseek-hit-analysis', tools: SEARCH },
    'hit/phyletic': {
        summary: 'clades the hits reach, or every hit under one NCBI taxon (--taxon)',
        skill: 'foldseek-phyletic-profile', tools: SEARCH, roles: ['rows', 'taxonomy'],
    },
    'msa/qc': { summary: 'alignment-wide occupancy, conservation and identity', skill: 'foldmason-qc', tools: ALIGNMENT },
    'msa/member-audit': { summary: 'per-member gaps, outliers and near-duplicates', skill: 'foldmason-qc', tools: ALIGNMENT },
    'msa/blocks': { summary: 'column blocks carried by the same members', skill: 'foldmason-qc', tools: ALIGNMENT },
    'msa/column-ranking': {
        summary: 'columns ranked by quality, or by conservation score (--sort conservation)',
        skill: 'foldmason-conserved-site', tools: ALIGNMENT,
    },
    'msa/column-composition': {
        summary: 'residue make-up of chosen columns, read in one entry',
        skill: 'foldmason-conserved-site', tools: ALIGNMENT, needs: ['columns', 'entry'],
    },
    'msa/column-residues': {
        summary: "each member's residue at chosen columns",
        skill: 'foldmason-conserved-site', tools: ALIGNMENT, needs: ['columns'],
    },
    'msa/compactness': {
        summary: 'how close chosen columns sit in a reference structure',
        skill: 'foldmason-conserved-site', tools: ALIGNMENT, needs: ['columns', 'reference'],
    },
    'msa/author-numbering': {
        summary: "chosen columns in a PDB file's author residue numbers",
        skill: 'foldmason-conserved-site', tools: ALIGNMENT, needs: ['columns', 'entry', 'structure'],
    },
    'folddisco/result-metrics': { summary: 'match counts, IDF and RMSD per database', skill: 'folddisco-analysis', tools: MOTIF },
    'folddisco/shortlist': { summary: 'matches worth inspecting, per database', skill: 'folddisco-analysis', tools: MOTIF },
    'folddisco/residue-retention': { summary: 'which motif residues the matches keep', skill: 'folddisco-analysis', tools: MOTIF },
    'folddisco/residue-distances': {
        summary: 'matches whose residue distances disagree with the query',
        skill: 'folddisco-analysis', tools: MOTIF,
    },
    'workflow/reach': {
        summary: 'targets this search shares with a FoldDisco result (--against)',
        skill: 'fold-vs-motif-reach', tools: SEARCH, needs: ['against'],
    },
});

// Roles whose absence stops the subcommand rather than degrading it.
export function neededRoles(spec) {
    return spec.roles.filter(role => {
        const rule = ROLE_RULES[role];
        if (rule.scope === 'per-db' || spec.requires === undefined) return rule.absent !== 'degrade';
        return spec.requires.includes(role);
    });
}

export function buildCatalog() {
    return {
        schema: CATALOG_SCHEMA,
        plugin: PLUGIN_NAME,
        cli: CLI_PATH,
        invocation: INVOCATION,
        subcommands: Object.entries(GUIDE).map(([name, guide]) => ({
            name,
            summary: guide.summary,
            skill: guide.skill,
            tools: [...guide.tools],
            roles: guide.roles ?? neededRoles(SUBCOMMANDS[name]),
            needs: (guide.needs ?? []).map(flag => `--${flag}`),
        })),
    };
}
