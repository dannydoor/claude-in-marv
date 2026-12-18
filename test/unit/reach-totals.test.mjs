// Reach counts the collections both sides searched apart from those only one side searched, and a
// family of collections as one.

import test from 'node:test';
import assert from 'node:assert/strict';
import { reachTotals } from '../../plugin/analysis/src/workflow/reach.mjs';

const carrier = (collection, base) => ({
    base,
    collection,
    matchLevel: 'structure',
    originals: new Set([base]),
    chains: new Set(),
    assemblies: new Set(),
    copies: new Set(),
    wholeKeys: new Set([base]),
    stripped: new Set(),
    databases: new Set([collection]),
    rows: 1,
    best: null,
    nodes: null,
    rmsd: null,
});
const side = spec => ({
    collections: new Map(Object.entries(spec).map(([collection, bases]) => [
        collection, new Map(bases.map(base => [base, carrier(collection, base)])),
    ])),
});
const counts = ({ exact, normalised, ambiguous, both, foldOnly, motifOnly }) =>
    ({ exact, normalised, ambiguous, both, foldOnly, motifOnly });

const fold = side({ pdb: ['1ABC', '2DEF'], 'afdb-swissprot': ['AF-P1', 'AF-P2'], esm30: ['MGYP1'] });
const motif = side({ pdb: ['1ABC', '3GHI'], 'afdb-uniprot50': ['AF-P1', 'AF-P3'] });
const families = { afdb: ['afdb-uniprot50', 'afdb-proteome', 'afdb-swissprot'] };

test('headline counts cover only collections both sides searched', () => {
    const { comparable } = reachTotals(fold, motif, families);
    assert.deepEqual(counts(comparable), { exact: 1, normalised: 0, ambiguous: 0, both: 1, foldOnly: 1, motifOnly: 1 });
});

test('every collection is counted on its own, and one-sided collections are marked', () => {
    const { byCollection } = reachTotals(fold, motif, families);
    assert.deepEqual(byCollection.map(entry => [entry.collection, entry.comparable, entry.both, entry.foldOnly, entry.motifOnly]), [
        ['afdb-swissprot', false, 0, 2, 0],
        ['afdb-uniprot50', false, 0, 0, 2],
        ['esm30', false, 0, 1, 0],
        ['pdb', true, 1, 1, 1],
    ]);
});

test('the all-collection counts add one-sided carriers and say how many there are', () => {
    const { all } = reachTotals(fold, motif, families);
    assert.deepEqual(counts(all), { exact: 1, normalised: 0, ambiguous: 0, both: 1, foldOnly: 4, motifOnly: 3 });
    assert.deepEqual(all.notComparable, { fold: 3, motif: 2 });
});

test('a family is matched as one collection across its databases', () => {
    const { families: [afdb] } = reachTotals(fold, motif, families);
    assert.equal(afdb.family, 'afdb');
    assert.deepEqual([afdb.fold, afdb.motif, afdb.comparable], [['afdb-swissprot'], ['afdb-uniprot50'], true]);
    assert.deepEqual(counts(afdb), { exact: 1, normalised: 0, ambiguous: 0, both: 1, foldOnly: 1, motifOnly: 1 });
});

test('an accession in two databases of one side is one carrier of the family', () => {
    const twice = side({ 'afdb-swissprot': ['AF-P1'], 'afdb-uniprot50': ['AF-P1', 'AF-P4'] });
    const other = side({ 'afdb-proteome': ['AF-P1'] });
    const { families: [afdb], comparable } = reachTotals(twice, other, families);
    assert.deepEqual(counts(afdb), { exact: 1, normalised: 0, ambiguous: 0, both: 1, foldOnly: 1, motifOnly: 0 });
    assert.deepEqual(counts(comparable), { exact: 0, normalised: 0, ambiguous: 0, both: 0, foldOnly: 0, motifOnly: 0 });
});

test('a family neither side searched is not reported', () => {
    const { families: reported } = reachTotals(side({ pdb: ['1ABC'] }), side({ pdb: ['1ABC'] }), families);
    assert.deepEqual(reported, []);
});
