# circleci-view

Generate visual dependency graphs from CircleCI configuration files.

## Usage

```bash
npm install
npm run build
node dist/cli.js sample-config.yml
open circleci-graph.html
```

The default output is an HTML file with one SVG graph per workflow.

```bash
# Render a specific workflow
node dist/cli.js sample-config.yml --workflow "main workflow" --out main.html

# Export other formats
node dist/cli.js sample-config.yml --format svg --workflow "PR workflow" --out pr.svg
node dist/cli.js sample-config.yml --format dot --out graph.dot
node dist/cli.js sample-config.yml --format mermaid --out graph.mmd
node dist/cli.js sample-config.yml --format json --out graph.json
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
