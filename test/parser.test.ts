import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parseCircleCiConfig } from "../src/parser.js";
import { renderDot } from "../src/renderers/dot.js";
import { renderMermaid } from "../src/renderers/mermaid.js";

const sampleConfigPath = new URL("../sample-config.yml", import.meta.url);

describe("parseCircleCiConfig", () => {
  it("extracts workflows, jobs, and dependencies from the sample CircleCI config", async () => {
    const source = await readFile(sampleConfigPath, "utf8");
    const config = parseCircleCiConfig(source);

    expect(config.workflows.map((workflow) => workflow.name)).toEqual(["build_and_test"]);

    const buildAndTestWorkflow = config.workflows.find((workflow) => workflow.name === "build_and_test");
    expect(buildAndTestWorkflow).toBeDefined();
    expect(buildAndTestWorkflow?.jobs.map((job) => [job.displayName, job.jobKey, job.type])).toEqual([
      ["build", "build", "job"],
      ["test", "test", "job"],
      ["hold", "hold", "approval"],
      ["deploy", "deploy", "job"],
    ]);
    expect(buildAndTestWorkflow?.edges).toEqual([
      { from: "build", to: "test" },
      { from: "build", to: "hold" },
      { from: "hold", to: "deploy" },
    ]);
  });

  it("handles approval jobs and status-qualified requires", () => {
    const config = parseCircleCiConfig(`
version: 2.1
workflows:
  build:
    jobs:
      - test
      - approve:
          type: approval
          requires:
            - test:
              - success
      - deploy:
          requires:
            - approve
`);

    expect(config.workflows[0].jobs.find((job) => job.displayName === "approve")?.type).toBe("approval");
    expect(config.workflows[0].edges).toEqual([
      { from: "test", to: "approve" },
      { from: "approve", to: "deploy" },
    ]);
  });
});

describe("renderers", () => {
  it("renders DOT and Mermaid output", () => {
    const config = parseCircleCiConfig(`
version: 2.1
workflows:
  build:
    jobs:
      - test
      - deploy:
          requires:
            - test
`);

    expect(renderDot(config)).toContain('"build:test" -> "build:deploy"');
    expect(renderMermaid(config)).toContain("-->");
  });
});
