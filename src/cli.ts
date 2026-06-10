#!/usr/bin/env node
import { dirname, resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { Command, InvalidArgumentError } from "commander";
import { parseCircleCiConfigFile } from "./parser.js";
import { renderDot } from "./renderers/dot.js";
import { renderHtml } from "./renderers/html.js";
import { renderMermaid } from "./renderers/mermaid.js";
import { renderSvg } from "./renderers/svg.js";
import type { CircleCiViewConfig } from "./model.js";

const formats = ["html", "svg", "dot", "mermaid", "json"] as const;
type OutputFormat = (typeof formats)[number];

type CliOptions = {
  format: OutputFormat;
  out?: string;
  workflow?: string;
};

const program = new Command()
  .name("circleci-view")
  .description("Generate visual dependency graphs from CircleCI configuration files.")
  .argument("<config>", "Path to a CircleCI config.yml file")
  .option("-f, --format <format>", "Output format: html, svg, dot, mermaid, json", parseFormat, "html")
  .option("-o, --out <path>", "Output file path. Defaults to circleci-graph.html for HTML; stdout otherwise.")
  .option("-w, --workflow <name>", "Render only one workflow by name")
  .showHelpAfterError()
  .parse();

const configPath = program.args[0];
const options = program.opts<CliOptions>();

try {
  const parsedConfig = await parseCircleCiConfigFile(configPath);
  const graphConfig = filterWorkflow(parsedConfig, options.workflow);
  const output = await renderOutput(graphConfig, options.format);
  await writeOutput(output, options);
  printWarnings(graphConfig.warnings);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}

function parseFormat(value: string): OutputFormat {
  if (formats.includes(value as OutputFormat)) {
    return value as OutputFormat;
  }

  throw new InvalidArgumentError(`Expected one of: ${formats.join(", ")}`);
}

function filterWorkflow(config: CircleCiViewConfig, workflowName?: string): CircleCiViewConfig {
  if (!workflowName) {
    return config;
  }

  const workflow = config.workflows.find((candidate) => candidate.name === workflowName);
  if (!workflow) {
    throw new Error(
      `Workflow ${JSON.stringify(workflowName)} not found. Available workflows: ${config.workflows
        .map((candidate) => JSON.stringify(candidate.name))
        .join(", ")}`,
    );
  }

  return {
    workflows: [workflow],
    warnings: workflow.warnings,
  };
}

async function renderOutput(config: CircleCiViewConfig, format: OutputFormat): Promise<string> {
  switch (format) {
    case "html":
      return renderHtml(config);
    case "svg":
      return renderSvg(config);
    case "dot":
      return renderDot(config);
    case "mermaid":
      return renderMermaid(config);
    case "json":
      return `${JSON.stringify(config, null, 2)}\n`;
  }
}

async function writeOutput(output: string, options: CliOptions): Promise<void> {
  const defaultHtmlOutput = options.format === "html" ? "circleci-graph.html" : undefined;
  const outputPath = options.out ?? defaultHtmlOutput;

  if (!outputPath) {
    process.stdout.write(output);
    return;
  }

  const resolvedOutputPath = resolve(outputPath);
  await mkdir(dirname(resolvedOutputPath), { recursive: true });
  await writeFile(resolvedOutputPath, output, "utf8");
  console.error(`Wrote ${resolvedOutputPath}`);
}

function printWarnings(warnings: string[]): void {
  for (const warning of warnings) {
    console.error(`Warning: ${warning}`);
  }
}
