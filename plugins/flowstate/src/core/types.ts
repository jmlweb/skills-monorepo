import { InvalidArgumentError } from "./errors.js";

export type EntityType = "task" | "idea" | "report" | "learning";

export type Priority = "P1" | "P2" | "P3" | "P4";

export type TaskStatus = "pending" | "active" | "blocked" | "complete";
export type IdeaStatus = "pending" | "approved" | "discarded";
export type ReportStatus = "pending" | "triaged" | "discarded";
export type LearningStatus = "active" | "superseded" | "archived";

export type ReportType = "bug" | "finding" | "improvement" | "security";
export type Severity = "critical" | "high" | "medium" | "low";
export type Complexity = "low" | "medium" | "high";

export const ENTITY_PREFIXES: Record<EntityType, string> = {
  task: "TSK",
  idea: "PLN",
  report: "RPT",
  learning: "LRN",
} as const;

export const PREFIX_TO_TYPE: Record<string, EntityType> = {
  TSK: "task",
  PLN: "idea",
  RPT: "report",
  LRN: "learning",
} as const;

export interface TaskFrontmatter {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
  readonly priority: Priority;
  readonly tags: readonly string[];
  readonly created: string;
  readonly source: string;
  readonly "depends-on": readonly string[];
  readonly started?: string;
  readonly completed?: string;
  readonly "blocked-by"?: string;
}

export interface IdeaFrontmatter {
  readonly id: string;
  readonly title: string;
  readonly status: IdeaStatus;
  readonly created: string;
  readonly complexity: Complexity;
  readonly reviewed?: string;
  readonly "task-id"?: string;
}

export interface ReportFrontmatter {
  readonly id: string;
  readonly title: string;
  readonly type: ReportType;
  readonly severity: Severity;
  readonly status: ReportStatus;
  readonly created: string;
  readonly triaged?: string;
  readonly "task-id"?: string;
}

export interface LearningFrontmatter {
  readonly id: string;
  readonly title: string;
  readonly status: LearningStatus;
  readonly tags: readonly string[];
  readonly task: string;
  readonly created: string;
}

export type Frontmatter =
  | TaskFrontmatter
  | IdeaFrontmatter
  | ReportFrontmatter
  | LearningFrontmatter;

const PRIORITIES = new Set<string>(["P1", "P2", "P3", "P4"]);
const COMPLEXITIES = new Set<string>(["low", "medium", "high"]);
const REPORT_TYPES = new Set<string>(["bug", "finding", "improvement", "security"]);
const SEVERITIES = new Set<string>(["critical", "high", "medium", "low"]);

export const validatePriority = (v: string): Priority => {
  if (!PRIORITIES.has(v)) {
    throw new InvalidArgumentError(
      `Invalid priority: "${v}". Expected: P1, P2, P3, P4`,
    );
  }
  return v as Priority;
};

export const validateComplexity = (v: string): Complexity => {
  if (!COMPLEXITIES.has(v)) {
    throw new InvalidArgumentError(
      `Invalid complexity: "${v}". Expected: low, medium, high`,
    );
  }
  return v as Complexity;
};

export const validateReportType = (v: string): ReportType => {
  if (!REPORT_TYPES.has(v)) {
    throw new InvalidArgumentError(
      `Invalid report type: "${v}". Expected: bug, finding, improvement, security`,
    );
  }
  return v as ReportType;
};

export const validateSeverity = (v: string): Severity => {
  if (!SEVERITIES.has(v)) {
    throw new InvalidArgumentError(
      `Invalid severity: "${v}". Expected: critical, high, medium, low`,
    );
  }
  return v as Severity;
};

// Titles live on one frontmatter line and in one index-table row; a line break would
// truncate the stored title and break the row.
export const validateTitle = (v: string): string => {
  if (v.trim() === "") {
    throw new InvalidArgumentError("Invalid title: it must not be empty or whitespace-only.");
  }
  if (/[\r\n]/.test(v)) {
    throw new InvalidArgumentError(
      "Invalid title: it must be a single line. Put the extra lines in --description or --body.",
    );
  }
  return v;
};

// Free-text flags written to frontmatter must stay on one line: a line break would add a key.
export const validateSingleLine = (flag: string, v: string): string => {
  if (/[\r\n]/.test(v)) {
    throw new InvalidArgumentError(
      `Invalid ${flag}: it must be a single line. Remove the line breaks, then retry.`,
    );
  }
  return v;
};

// Three or more digits: GitHub-mode IDs are issue numbers, which outgrow the zero padding.
export const validateTaskId = (v: string): string => {
  if (!/^TSK-\d{3,}$/.test(v)) {
    throw new InvalidArgumentError(
      `Invalid --task-id: ${JSON.stringify(v)}. Use a task ID like TSK-001.`,
    );
  }
  return v;
};

export type IdeaDecision = Exclude<IdeaStatus, "pending">;
export type ReportDecision = Exclude<ReportStatus, "pending">;

const IDEA_DECISIONS = new Set<string>(["approved", "discarded"]);
const REPORT_DECISIONS = new Set<string>(["triaged", "discarded"]);

export const validateIdeaDecision = (v: string): IdeaDecision => {
  if (!IDEA_DECISIONS.has(v)) {
    throw new InvalidArgumentError(
      `Invalid --status value: "${v}". Expected: approved, discarded`,
    );
  }
  return v as IdeaDecision;
};

export const validateReportDecision = (v: string): ReportDecision => {
  if (!REPORT_DECISIONS.has(v)) {
    throw new InvalidArgumentError(
      `Invalid --status value: "${v}". Expected: triaged, discarded`,
    );
  }
  return v as ReportDecision;
};

// Moved ideas and reports cannot be moved again, so a missing or stray link could never be repaired.
export const validateDecisionTaskId = (
  status: IdeaDecision | ReportDecision,
  taskId: string | undefined,
): string | undefined => {
  if (status === "discarded") {
    if (taskId !== undefined) {
      throw new InvalidArgumentError(
        "--status discarded does not accept --task-id. Remove --task-id to discard without a task.",
      );
    }
    return undefined;
  }
  if (taskId === undefined) {
    throw new InvalidArgumentError(
      `--status ${status} requires --task-id <TSK-XXX>. Create the task with "flowstate task-create", then pass its ID.`,
    );
  }
  return validateTaskId(taskId);
};

export interface ParsedDocument<T = Record<string, unknown>> {
  readonly frontmatter: T;
  readonly body: string;
}
