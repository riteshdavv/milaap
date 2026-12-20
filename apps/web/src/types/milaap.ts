export type ZoneType = "heated_centre" | "warm_inner" | "near_window" | "near_entrance";

export type Guest = {
  guest_id: string;
  event_id: string;
  name: string;
  group_id: string;
  accessibility: {
    requires_accessible_table: boolean;
    requires_clear_route: boolean;
  };
  preferences: {
    warmth: "low" | "medium" | "high" | number;
    stage_visibility: "low" | "medium" | "high" | number;
  };
  relationships: {
    must_sit_with: string[];
    cannot_sit_with: string[];
    prefer_near: string[];
  };
  locked_table_id: string | null;
  active: boolean;
};

export type VenueTable = {
  table_id: string;
  event_id: string;
  label: string;
  capacity: number;
  zone: ZoneType;
  position: { x: number; y: number };
  attributes: {
    accessible: boolean;
    clear_route: boolean;
    warmth_score: number;
    stage_visibility_score: number;
    near_window: boolean;
    near_entrance: boolean;
  };
  active: boolean;
};

export type ConstraintRule = {
  constraint_id: string;
  event_id?: string;
  type:
    | "cannot_share_table"
    | "must_share_table"
    | "prefer_zone"
    | "avoid_zone"
    | "prefer_near"
    | "assign_table"
    | "avoid_table";
  guest_ids: string[];
  zone?: ZoneType;
  table_id?: string;
  priority: "hard" | "soft";
  source: "manual" | "ai_assisted" | "imported";
  enabled: boolean;
  reason?: string;
  confidence?: number;
};

export type Assignment = {
  guest_id: string;
  table_id: string;
  seat_number: number;
};

export type SolverValidation = {
  valid: boolean;
  checks: {
    all_guests_seated?: boolean;
    capacity_valid?: boolean;
    conflicts_valid?: boolean;
    accessibility_valid?: boolean;
    locked_assignments_valid?: boolean;
    must_sit_together_valid?: boolean;
  };
  violations: Array<{ rule: string; message: string }>;
};

export type SolverChanges = {
  moved_guests: number;
  moved_groups?: number;
  unchanged_guests: number;
  newly_seated_guests: number;
  swaps?: Array<{
    table_a: string;
    table_b: string;
    count: number;
  }>;
  summary?: string;
  moves: Array<{
    guest_id: string;
    guest_name?: string;
    group_id?: string;
    from_table_id: string;
    to_table_id: string;
  }>;
};

export type StepFunctionsStep = {
  name: string;
  status: "SUCCEEDED" | "FAILED" | "SKIPPED";
  durationMs: number;
  detail: string;
};

export type SolveResponse = {
  status: "OPTIMAL" | "FEASIBLE" | "INFEASIBLE" | "UNKNOWN";
  plan_version: number;
  assignments: Assignment[];
  objective_score: number | null;
  solver_metrics: {
    runtime_ms: number;
    wall_time_s?: number;
    guest_count: number;
    table_count: number;
    constraint_count: number;
    decision_variables?: number;
  };
  validation: SolverValidation;
  changes: SolverChanges | null;
  diagnostics: {
    summary: string;
    issues: Array<{ code?: string; message: string }>;
    suggestions: string[];
  } | null;
  workflow_trace?: StepFunctionsStep[];
};

export type SceneMode =
  | "opening"
  | "intro"
  | "venue_overview"
  | "table_approach"
  | "table_inspection"
  | "guest_management"
  | "assistant"
  | "solving"
  | "result_review";

export type CameraMode = "establishing" | "overview" | "approach" | "inspection";

export type CharacterId = "ananya" | "kabir" | "meera";

export type HudPointerTarget = "optimise" | "layers" | "assistant_guests" | "camera";

export type DialogueLine = {
  id: string;
  characterId: CharacterId;
  expression: "happy" | "worried" | "neutral";
  text: string;
  next?: string;
  pointer?: HudPointerTarget;
  choices?: Array<{
    label: string;
    next?: string;
    action?: "enter_venue" | "open_assistant" | "inspect_table" | "open_architecture" | "close";
    tableId?: string;
  }>;
};
