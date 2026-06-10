import { instance } from "@viz-js/viz";
import type { CircleCiViewConfig, WorkflowGraph } from "../model.js";
import { renderDot, renderWorkflowDot } from "./dot.js";

export async function renderWorkflowSvg(workflow: WorkflowGraph): Promise<string> {
  return renderDotToSvg(renderWorkflowDot(workflow));
}

export async function renderSvg(config: CircleCiViewConfig): Promise<string> {
  return renderDotToSvg(renderDot(config));
}

async function renderDotToSvg(dot: string): Promise<string> {
  const viz = await instance();
  return viz.renderString(dot, { format: "svg", engine: "dot" });
}
