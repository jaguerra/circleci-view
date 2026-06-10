export type WorkflowJobType = "job" | "approval" | "missing";

export type CircleCiViewConfig = {
  workflows: WorkflowGraph[];
  warnings: string[];
};

export type WorkflowGraph = {
  name: string;
  condition?: unknown;
  jobs: WorkflowJob[];
  edges: DependencyEdge[];
  warnings: string[];
};

export type WorkflowJob = {
  id: string;
  workflowName: string;
  jobKey: string;
  displayName: string;
  type: WorkflowJobType;
  requires: string[];
  context?: string | string[];
  parameters: Record<string, unknown>;
};

export type DependencyEdge = {
  from: string;
  to: string;
  unresolved?: boolean;
};
