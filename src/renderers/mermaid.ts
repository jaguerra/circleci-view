import type { CircleCiViewConfig, WorkflowGraph, WorkflowJob } from "../model.js";

export function renderWorkflowMermaid(workflow: WorkflowGraph): string {
  return renderMermaid({ workflows: [workflow], warnings: workflow.warnings });
}

export function renderMermaid(config: CircleCiViewConfig): string {
  const lines = [
    "flowchart LR",
    "  classDef job fill:#f8fafc,stroke:#94a3b8,color:#0f172a;",
    "  classDef approval fill:#fef3c7,stroke:#f59e0b,color:#0f172a;",
    "  classDef missing fill:#fee2e2,stroke:#ef4444,color:#991b1b,stroke-dasharray: 5 5;",
  ];

  config.workflows.forEach((workflow, workflowIndex) => {
    lines.push(`  subgraph ${workflowNodeId(workflowIndex)}[${mermaidString(workflow.name)}]`);

    workflow.jobs.forEach((job, jobIndex) => {
      const nodeId = jobNodeId(workflowIndex, jobIndex);
      lines.push(`    ${nodeId}${nodeShape(job)}`);
      lines.push(`    class ${nodeId} ${job.type};`);
    });

    const indexByJobId = new Map(workflow.jobs.map((job, jobIndex) => [job.id, jobIndex]));
    workflow.edges.forEach((edge) => {
      const fromIndex = indexByJobId.get(edge.from);
      const toIndex = indexByJobId.get(edge.to);
      if (fromIndex === undefined || toIndex === undefined) {
        return;
      }

      const arrow = edge.unresolved ? "-.->" : "-->";
      lines.push(`    ${jobNodeId(workflowIndex, fromIndex)} ${arrow} ${jobNodeId(workflowIndex, toIndex)}`);
    });

    lines.push("  end");
  });

  return `${lines.join("\n")}\n`;
}

function nodeShape(job: WorkflowJob): string {
  const label = job.jobKey !== job.displayName ? `${job.displayName}<br/>${job.jobKey}` : job.displayName;

  if (job.type === "approval") {
    return `{${mermaidString(label)}}`;
  }

  if (job.type === "missing") {
    return `[${mermaidString(`${job.displayName}<br/>missing dependency`)}]`;
  }

  return `[${mermaidString(label)}]`;
}

function workflowNodeId(workflowIndex: number): string {
  return `workflow_${workflowIndex}`;
}

function jobNodeId(workflowIndex: number, jobIndex: number): string {
  return `workflow_${workflowIndex}_job_${jobIndex}`;
}

function mermaidString(value: string): string {
  return JSON.stringify(value);
}
