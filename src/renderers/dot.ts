import type { CircleCiViewConfig, WorkflowGraph, WorkflowJob } from "../model.js";

export function renderWorkflowDot(workflow: WorkflowGraph): string {
  return renderDot({ workflows: [workflow], warnings: workflow.warnings });
}

export function renderDot(config: CircleCiViewConfig): string {
  const lines = [
    "digraph CircleCI {",
    "  graph [rankdir=LR, compound=true, fontname=Helvetica, bgcolor=\"transparent\", pad=0.25, nodesep=0.45, ranksep=0.8];",
    "  node [shape=box, style=\"rounded,filled\", fontname=Helvetica, fontsize=11, color=\"#94a3b8\", penwidth=1.4, fillcolor=\"#f8fafc\", fontcolor=\"#0f172a\"];",
    "  edge [fontname=Helvetica, fontsize=10, color=\"#64748b\", arrowsize=0.8, penwidth=1.3];",
  ];

  const multipleWorkflows = config.workflows.length > 1;
  for (const workflow of config.workflows) {
    const prefix = nodePrefix(workflow.name);

    if (multipleWorkflows) {
      lines.push(`  subgraph cluster_${prefix} {`);
      lines.push(`    label=${dotString(workflow.name)};`);
      lines.push("    color=\"#cbd5e1\";");
      lines.push("    penwidth=1.5;");
      lines.push("    style=\"rounded\";");
      lines.push("    bgcolor=\"#ffffff\";");
    }

    const indent = multipleWorkflows ? "    " : "  ";
    for (const job of workflow.jobs) {
      lines.push(`${indent}${dotNodeId(workflow.name, job.id)} [${renderNodeAttributes(job)}];`);
    }

    for (const edge of workflow.edges) {
      const attributes = edge.unresolved ? " [color=\"#ef4444\", style=\"dashed\", penwidth=1.8]" : "";
      lines.push(
        `${indent}${dotNodeId(workflow.name, edge.from)} -> ${dotNodeId(workflow.name, edge.to)}${attributes};`,
      );
    }

    if (multipleWorkflows) {
      lines.push("  }");
    }
  }

  lines.push("}");
  return `${lines.join("\n")}\n`;
}

function renderNodeAttributes(job: WorkflowJob): string {
  const attributes: Record<string, string> = {
    label: renderNodeLabel(job),
  };

  if (job.type === "approval") {
    attributes.shape = "diamond";
    attributes.fillcolor = "#fef3c7";
    attributes.color = "#f59e0b";
  }

  if (job.type === "missing") {
    attributes.style = "rounded,filled,dashed";
    attributes.fillcolor = "#fee2e2";
    attributes.color = "#ef4444";
    attributes.fontcolor = "#991b1b";
  }

  return Object.entries(attributes)
    .map(([key, value]) => `${key}=${dotString(value)}`)
    .join(", ");
}

function renderNodeLabel(job: WorkflowJob): string {
  if (job.type === "missing") {
    return `${job.displayName}\nmissing dependency`;
  }

  if (job.jobKey !== job.displayName) {
    return `${job.displayName}\n${job.jobKey}`;
  }

  if (job.type === "approval") {
    return `${job.displayName}\napproval`;
  }

  return job.displayName;
}

function dotNodeId(workflowName: string, jobId: string): string {
  return dotString(`${workflowName}:${jobId}`);
}

function nodePrefix(workflowName: string): string {
  return workflowName.replace(/[^A-Za-z0-9_]/g, "_");
}

function dotString(value: string): string {
  return JSON.stringify(value);
}
