# circleci-view

Generate visual dependency graphs from CircleCI configuration files.

## Installation

```bash
# Run without installing globally
npx circleci-view .circleci/config.yml

# Or install globally
npm install --global circleci-view
circleci-view .circleci/config.yml
```

You can also install directly from GitHub. The package builds itself on install via `prepare`:

```bash
npx github:jaguerra/circleci-view .circleci/config.yml
npm install --global github:jaguerra/circleci-view
```

## Usage

The default output is an HTML file with one SVG graph per workflow.

```bash
circleci-view sample-config.yml
open circleci-graph.html

# Render a specific workflow
circleci-view sample-config.yml --workflow "main workflow" --out main.html

# Export other formats
circleci-view sample-config.yml --format svg --workflow "PR workflow" --out pr.svg
circleci-view sample-config.yml --format dot --out graph.dot
circleci-view sample-config.yml --format mermaid --out graph.mmd
circleci-view sample-config.yml --format json --out graph.json
```

## What it understands

- all workflows in a CircleCI config
- plain workflow jobs, for example `- tests`
- configured workflow jobs, for example `- tests: { name: "Unit tests" }`
- dependencies from `requires`
- dependencies that reference renamed jobs by workflow display name
- approval jobs via `type: approval`
- repeated job definitions with different workflow names
- unresolved dependencies, rendered as dashed red nodes/edges

## Architecture

```text
src/
├── cli.ts                 CLI entrypoint
├── parser.ts              YAML parser and CircleCI workflow normalizer
├── model.ts               Graph model types
└── renderers/
    ├── dot.ts             Graphviz DOT output
    ├── svg.ts             SVG output through @viz-js/viz
    ├── html.ts            HTML page with embedded SVG graphs
    └── mermaid.ts         Mermaid flowchart output
```

The parser normalizes CircleCI workflow jobs into a DAG model, then renderers transform that model into visual or machine-readable formats.
