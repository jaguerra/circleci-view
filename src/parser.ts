import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import type { CircleCiViewConfig, DependencyEdge, WorkflowGraph, WorkflowJob, WorkflowJobType } from "./model.js";

export async function parseCircleCiConfigFile(path: string): Promise<CircleCiViewConfig> {
  const source = await readFile(path, "utf8");
  return parseCircleCiConfig(source);
}

export function parseCircleCiConfig(source: string): CircleCiViewConfig {
  const config = parse(source) as Record<string, unknown> | null;
  const warnings: string[] = [];

  if (!isRecord(config)) {
    return { workflows: [], warnings: ["Config is empty or is not a YAML mapping."] };
  }

  const workflowsConfig = config.workflows;
  if (!isRecord(workflowsConfig)) {
    return { workflows: [], warnings: ["No workflows mapping found in config."] };
  }

  const workflows: WorkflowGraph[] = [];

  for (const [workflowName, workflowValue] of Object.entries(workflowsConfig)) {
    // CircleCI 2.0 configs may include `workflows: { version: 2, ... }`.
    if (workflowName === "version") {
      continue;
    }

    if (!isRecord(workflowValue)) {
      warnings.push(`Workflow ${quote(workflowName)} is not a mapping; skipping.`);
      continue;
    }

    workflows.push(normalizeWorkflow(workflowName, workflowValue));
  }

  return {
    workflows,
    warnings: [...warnings, ...workflows.flatMap((workflow) => workflow.warnings)],
  };
}

function normalizeWorkflow(name: string, workflowConfig: Record<string, unknown>): WorkflowGraph {
  const warnings: string[] = [];
  const rawJobs = workflowConfig.jobs;
  const jobs: WorkflowJob[] = [];
  const jobsByDisplayName = new Map<string, WorkflowJob>();
  const displayNameCounts = new Map<string, number>();

  if (!Array.isArray(rawJobs)) {
    warnings.push(`Workflow ${quote(name)} has no jobs array.`);
    return {
      name,
      condition: workflowConfig.when,
      jobs,
      edges: [],
      warnings,
    };
  }

  for (const [index, rawJob] of rawJobs.entries()) {
    const parsedJob = parseWorkflowJob(rawJob, name, index, warnings);
    if (!parsedJob) {
      continue;
    }

    const existingDisplayNameCount = displayNameCounts.get(parsedJob.displayName) ?? 0;
    const job = {
      ...parsedJob,
      id:
        existingDisplayNameCount === 0
          ? parsedJob.displayName
          : `${parsedJob.displayName}#${existingDisplayNameCount + 1}`,
    };

    if (existingDisplayNameCount > 0) {
      warnings.push(
        `Workflow ${quote(name)} contains duplicate job display name ${quote(parsedJob.displayName)}; ` +
          "dependency references to this name are ambiguous.",
      );
    } else {
      jobsByDisplayName.set(job.displayName, job);
    }

    displayNameCounts.set(job.displayName, existingDisplayNameCount + 1);
    jobs.push(job);
  }

  const edges: DependencyEdge[] = [];
  const missingJobs = new Map<string, WorkflowJob>();

  for (const job of jobs) {
    for (const dependencyName of job.requires) {
      const dependency = jobsByDisplayName.get(dependencyName);
      if (dependency) {
        edges.push({ from: dependency.id, to: job.id });
        continue;
      }

      warnings.push(
        `Workflow ${quote(name)} job ${quote(job.displayName)} requires unknown job ${quote(dependencyName)}.`,
      );

      let missingJob = missingJobs.get(dependencyName);
      if (!missingJob) {
        missingJob = {
          id: dependencyName,
          workflowName: name,
          jobKey: dependencyName,
          displayName: dependencyName,
          type: "missing",
          requires: [],
          parameters: {},
        };
        missingJobs.set(dependencyName, missingJob);
      }
      edges.push({ from: missingJob.id, to: job.id, unresolved: true });
    }
  }

  return {
    name,
    condition: workflowConfig.when,
    jobs: [...jobs, ...missingJobs.values()],
    edges,
    warnings,
  };
}

function parseWorkflowJob(
  rawJob: unknown,
  workflowName: string,
  index: number,
  warnings: string[],
): WorkflowJob | undefined {
  if (typeof rawJob === "string") {
    return createWorkflowJob({ workflowName, jobKey: rawJob, parameters: {} });
  }

  if (!isRecord(rawJob)) {
    warnings.push(`Workflow ${quote(workflowName)} job at index ${index} is not a string or mapping; skipping.`);
    return undefined;
  }

  const entries = Object.entries(rawJob);
  if (entries.length !== 1) {
    warnings.push(
      `Workflow ${quote(workflowName)} job at index ${index} should contain exactly one job key; skipping.`,
    );
    return undefined;
  }

  const [jobKey, rawParameters] = entries[0];
  const parameters = isRecord(rawParameters) ? rawParameters : {};
  return createWorkflowJob({ workflowName, jobKey, parameters });
}

function createWorkflowJob({
  workflowName,
  jobKey,
  parameters,
}: {
  workflowName: string;
  jobKey: string;
  parameters: Record<string, unknown>;
}): WorkflowJob {
  const displayName = typeof parameters.name === "string" ? parameters.name : jobKey;
  const type = getWorkflowJobType(parameters);

  return {
    id: displayName,
    workflowName,
    jobKey,
    displayName,
    type,
    requires: normalizeRequires(parameters.requires),
    context: normalizeContext(parameters.context),
    parameters,
  };
}

function getWorkflowJobType(parameters: Record<string, unknown>): WorkflowJobType {
  return parameters.type === "approval" ? "approval" : "job";
}

function normalizeRequires(rawRequires: unknown): string[] {
  if (!Array.isArray(rawRequires)) {
    return [];
  }

  return rawRequires.flatMap((requirement) => {
    if (typeof requirement === "string") {
      return [requirement];
    }

    // CircleCI also supports status-qualified dependencies, for example:
    // requires:
    //   - build:
    //     - success
    //     - failed
    if (isRecord(requirement)) {
      return Object.keys(requirement);
    }

    return [];
  });
}

function normalizeContext(rawContext: unknown): string | string[] | undefined {
  if (typeof rawContext === "string") {
    return rawContext;
  }

  if (Array.isArray(rawContext) && rawContext.every((item) => typeof item === "string")) {
    return rawContext;
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function quote(value: string): string {
  return JSON.stringify(value);
}
