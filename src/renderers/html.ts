import type { CircleCiViewConfig, WorkflowGraph } from "../model.js";
import { renderWorkflowSvg } from "./svg.js";

export async function renderHtml(config: CircleCiViewConfig): Promise<string> {
  const workflowSections = await Promise.all(config.workflows.map(renderWorkflowSection));
  const title = "CircleCI dependency graph";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      color-scheme: light;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #0f172a;
      background: #f8fafc;
    }
    body { margin: 0; }
    main { max-width: 1440px; margin: 0 auto; padding: 32px; }
    header { margin-bottom: 28px; }
    h1 { margin: 0 0 8px; font-size: 32px; }
    h2 { margin: 0; font-size: 22px; }
    .summary { color: #475569; margin: 0; }
    .workflow {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06);
      margin: 24px 0;
      overflow: hidden;
    }
    .workflow-header {
      display: flex;
      gap: 16px;
      justify-content: space-between;
      align-items: start;
      padding: 20px 24px;
      border-bottom: 1px solid #e2e8f0;
      background: linear-gradient(180deg, #fff, #f8fafc);
    }
    .meta { color: #64748b; font-size: 13px; margin-top: 6px; }
    .graph { overflow: auto; padding: 24px; }
    .graph svg { display: block; max-width: none; height: auto; }
    details { margin-top: 12px; }
    summary { cursor: pointer; color: #475569; }
    pre {
      background: #0f172a;
      color: #e2e8f0;
      border-radius: 10px;
      overflow: auto;
      padding: 12px;
      font-size: 12px;
    }
    .warnings {
      margin: 12px 24px 0;
      padding: 12px 16px;
      border: 1px solid #fecaca;
      border-radius: 12px;
      background: #fef2f2;
      color: #991b1b;
    }
    .warnings ul { margin: 8px 0 0; padding-left: 20px; }
    .legend { display: flex; gap: 12px; flex-wrap: wrap; color: #475569; font-size: 13px; }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .swatch { width: 14px; height: 14px; border-radius: 4px; border: 1px solid #94a3b8; background: #f8fafc; }
    .swatch.approval { background: #fef3c7; border-color: #f59e0b; transform: rotate(45deg) scale(0.8); }
    .swatch.missing { background: #fee2e2; border-color: #ef4444; border-style: dashed; }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(title)}</h1>
      <p class="summary">${config.workflows.length} workflow${config.workflows.length === 1 ? "" : "s"} rendered.</p>
      <div class="legend" aria-label="Legend">
        <span><i class="swatch"></i>Job</span>
        <span><i class="swatch approval"></i>Approval</span>
        <span><i class="swatch missing"></i>Missing dependency</span>
      </div>
    </header>
    ${renderWarnings(config.warnings)}
    ${workflowSections.join("\n")}
  </main>
</body>
</html>
`;
}

async function renderWorkflowSection(workflow: WorkflowGraph): Promise<string> {
  const svg = await renderWorkflowSvg(workflow);

  return `<section class="workflow">
  <div class="workflow-header">
    <div>
      <h2>${escapeHtml(workflow.name)}</h2>
      <div class="meta">${workflow.jobs.length} jobs · ${workflow.edges.length} dependencies</div>
      ${renderCondition(workflow.condition)}
    </div>
  </div>
  ${renderWarnings(workflow.warnings)}
  <div class="graph">${svg}</div>
</section>`;
}

function renderCondition(condition: unknown): string {
  if (condition === undefined) {
    return "";
  }

  return `<details>
  <summary>Workflow condition</summary>
  <pre>${escapeHtml(JSON.stringify(condition, null, 2))}</pre>
</details>`;
}

function renderWarnings(warnings: string[]): string {
  if (warnings.length === 0) {
    return "";
  }

  return `<div class="warnings"><strong>Warnings</strong><ul>${warnings
    .map((warning) => `<li>${escapeHtml(warning)}</li>`)
    .join("")}</ul></div>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
