# Changelog

## 2.4.0 — 2026-12-18

### Added

- The launcher copies the analysis CLI into `.analysis` in the shared folder, replacing the copy whole when the CLI changes, and names it in `MARV_ANALYSIS_SHARED_CLI`. With a Marv API runtime that reads it, an export's `analysis.command` runs that copy, so a Cowork session runs the analysis through `device_bash` on the export where it is instead of staging it.
- `workflow/reach` reports `byCollection`, `allCollections` with its one-sided share in `notComparable`, and `families`, which counts the AFDB databases as one collection so an accession matches across them.

### Changed

- `workflow/reach` is analysis version 2. Its top-level counts (`exact`, `normalised`, `ambiguous`, `both`, `foldOnly`, `motifOnly`) cover only collections both sides searched; a collection only one side searched is counted in `allCollections`. Its collection data is `reach-v2.json`, `collections-3`.

## 2.3.2 — 2026-12-15

### Fixed

- As the DB name changed, made `reach` script to support the brand new names

### Changed

- Now test scripts structure of sources instead of actual wordings and copied data

## 2.3.1 — 2026-12-11

### Changed

- Now chains from hits sent from folddisco are extracted only when they are multimeric hits.

## 2.3.0 — 2026-12-09

### Added

- `analysis/data/catalog.json` lists every analysis subcommand with what it is for, its skill, the result tools and roles it reads, and the flags it needs. The plugin's launcher passes it to the Marv API server as `MARV_ANALYSIS_CATALOG`; a server that reads it suggests the fitting analyses with each export. Under Claude Code, which runs those commands on the same machine, the launcher also passes the CLI's path as `MARV_ANALYSIS_CLI`.
- `msa/column-ranking` ranks columns by the export's quality statistic, which tolerates a single unlike residue and a few gaps, and by the stricter conservation score with `--sort conservation`; `columns.tsv` and `columns-ranked.tsv` report `quality`. The `foldmason-conserved-site` skill and the interpretation reference explain and define both measures.

### Changed

- Cowork runs the plugin's own MCP server. Claude Desktop drops a plugin server that references `${user_config.*}`, so `.mcp.json` passes the server no settings and the manifest declares no `userConfig`.
- The server's settings come from the environment, then `.marv/config.json` in the home folder (`baseUrl`, `sharedDir`), then the defaults, and its state lives in that `.marv` folder under both Claude Code and Cowork; state that Claude Code kept in the plugin data folder before is not read.
- Skill descriptions name the tasks and analysis subcommands each skill covers; `msa/author-numbering` belongs to `foldmason-conserved-site`.
- `foldseek-analyze` needs only `--artifact-root` for a Marv export: `--shared-root` defaults to the directory holding `exports/`, and `--out` to a new temporary directory reported as `out`.
- `foldseek-analyze` without a subcommand lists every subcommand with what it is for.

### Removed

- The Marv API Desktop extension (MCPB) is no longer built, checked or published with the plugin; releases carry the `.plugin` file alone.

## 2.2.0 — 2026-12-07

Bundles MCP Runtime 0.3.0.

### Fixed

- AFDB fetch now works without rejection.
- Forwarding hits from NMR ensemble, assembly multimer, pdb folddisco all now work.

## 2.1.2 — 2026-09-19

Analysis-output fixes; the bundled MCP runtime remains 0.2.0.

### Fixed

- `folddisco/residue-distances` now fills the `database` column it declares. `residue-distances.tsv`, `hit-distance-summary.tsv` and `residue-distance-summary.tsv` carried the roster identity as `dbIndex` only, so the declared `database` id was written empty in every row of all three tables, and a join by database name silently produced an empty key.
- `msa/compactness` now names `pairwise.tsv` rows by the exported residue label, as its documented contract states. It emitted the 1-based alignment column instead, which reads as a residue number and mislabels the rows; the measured `distanceA` was unaffected.

### Changed

- `pairwise.tsv` carries `aColumn` and `bColumn` beside the labels, so the table joins to `column-residues.tsv` and to the `--columns` selector without a second run. The compactness summary reports the residue label with each entry of `residues[]` and `residueSpread[]`.
- `msa/compactness` records an `INTEGRITY_ISSUE` warning when the residue map resolves a column but exports no label for it, rather than writing a blank cell without explanation.
- FoldDisco and conserved-site guidance now states that tables from one artifact are joined on `dbIndex`, with `database` kept as a display id.

## 2.1.1 — 2026-09-16

Guidance-only update; the bundled MCP runtime remains 0.2.0.

### Changed

- Foldseek and Multimer workflows may rerun the same query with a reasoned change to the database set, search mode, taxonomy filter, query chain, or supported iterative-search setting, while preserving and comparing earlier results.
- FoldDisco guidance now treats motif composition, query entry, and database scope as revisable axes, and distinguishes saturation from evidence of an overly broad or overly restrictive motif.
- Reports record why each revision was made, what changed, and what the comparison supports without treating hit count or incomparable scores as automatic improvement.

## 2.1.0 — 2026-09-15

Renamed. The plugin is `claude-in-marv`, published from the `steinegger-lab` marketplace, and the server it bundles is `Marv API`.
This release also incorporates workflow improvements identified during an end-to-end trial.

### Requires

- MCP runtime 0.2.0. Claude Code uses the pinned runtime bundled here; Cowork requires the matching Desktop MCPB.
- The server writes to `marv-shared` under the current user's home unless overridden.

### Changed

- **Breaking.** Install as `claude-in-marv@steinegger-lab`, not `foldseek-server@foldseek-server-tools`. Claude treats the renamed plugin as a different plugin: remove the old one, install this one, and start a fresh session.
- **Breaking.** The bundled server declares itself `Marv API`, so its tools are namespaced `Marv_API` instead of `Foldseek_Server`. Anything that named the old prefix must be updated.
- **Breaking.** Server configuration is `MARV_*` instead of `FOLDSEEK_SERVER_*`; the state directory is a `.marv` folder and the shared folder is `marv-shared`, both under the current user's home. Results, selections and exports cached under the old paths are neither read nor migrated.
- Release files are `claude-in-marv-v2.1.0.plugin` and `marv-api-v0.2.0.mcpb`.
- The `Server URL` setting now reads "Foldseek Search Server": it names the upstream deployment being searched, not the server this plugin bundles.

### Analysis and workflow improvements

- Multi-chain Foldseek and Multimer results expose the query-chain mapping, preserve the selected `queryIdx`, and add only that selected query chain when forwarding hits to FoldMason.
- Hit and member-candidate tables now include query and target lengths plus aligned spans for detecting partial alignments, domain mismatches, and length outliers.
- `msa/column-composition` replaces the former substitution-oriented command and reports residue frequencies, conserved properties, occupancy, and reference context without choosing a motif automatically.
- The new `msa/column-residues` table maps shortlisted columns across all alignment members, including gaps and modelled residue labels.
- Alignment guidance now asks the agent to reconsider redundant, divergent, gap-rich, or wrong-domain member sets when they obscure a useful conservation signal.

## 2.0.0 — 2026-09-08

Runs Foldseek, Multimer, FoldMason and Folddisco through the Foldseek MCP server, and analyses exported results with a local CLI.

### Requires

- Claude Code uses the pinned MCP runtime bundled here.
  Cowork requires the server version in `mcp-version.json` as a separate Desktop MCPB.
- The server writes to `marv-shared` under the current user's home unless overridden.

### Nine skills

- `server-operations` — Foldseek, Multimer, FoldMason and FoldDisco jobs: databases, validated submission, polling, summaries, exports, hit selections and forwarding.
  It cannot select columns; that reroutes to `foldmason-motif-forwarding`.
- `foldseek-hit-analysis` — a finished hit table: which databases carry signal, how the ranking field spreads, per-residue query coverage and observations for an explicit member choice.
- `foldseek-phyletic-profile` — clade counts, coverage, evenness, per-clade sequence-identity ranges and optional hit extraction by NCBI taxon ancestry.
- `foldmason-qc` — reports occupancy, conservation, identity, coverage, and agreement observations for an alignment without collapsing them into a categorical grade.
- `foldmason-conserved-site` — ranks columns by conservation and reports geometry as a separate annotation for an explicit residue choice.
- `foldmason-motif-forwarding` — chosen MSA columns into a FoldDisco search against a named reference entry, the returned motif and residue mapping verified first.
  The only skill that calls `select_msa_columns` or forwards to FoldDisco.
- `folddisco-analysis` — a finished motif hit table: motif coverage, RMSD distributions, residue retention, gap-aware residue distances and candidates for manual review.
- `fold-vs-motif-reach` — intersects a fold-level carrier set with a motif-level one, establishing a common query first.
- `structural-analysis-workflow` — sequences the other eight for an end-to-end goal and permits reasoned, recorded revisions of the member or residue selection.

### Local analysis

`foldseek-analyze` reads an exported artifact and writes a deterministic `result.json` and its tables, under the subcommand groups `hit/`, `msa/`, `folddisco/` and `workflow/`.
It reports observations and candidates without choosing them.
Hit candidate tables include query and target lengths and aligned spans for domain and partial-alignment review.
Column composition and per-member residue mapping expose the evidence behind a column choice without proposing a motif automatically.
The skills require explicit criteria and a named choice before MCP tools save a selection.

### Upgrading from 1.x

**Breaking, and 2.0.0 keeps the 1.x plugin name — installing it displaces 1.8.x rather than joining it.** Never have both installed, and start a fresh session after installing.

1.x drove the Foldseek web interface through in-page JavaScript and required a browser; 2.0.0 requires an MCP server and no browser.
No configuration or workflow carries over.
