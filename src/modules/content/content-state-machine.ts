import type { ContentVersionStatus } from "@prisma/client";

export type ContentStatus = ContentVersionStatus;

const ALLOWED_TRANSITIONS: Record<ContentStatus, readonly ContentStatus[]> = {
  DRAFT: ["IN_REVIEW", "WITHDRAWN"],
  IN_REVIEW: ["APPROVED", "CHANGES_REQUESTED", "REJECTED"],
  CHANGES_REQUESTED: ["IN_REVIEW", "WITHDRAWN"],
  APPROVED: ["PUBLISHED", "SCHEDULED", "WITHDRAWN"],
  SCHEDULED: ["PUBLISHED", "WITHDRAWN"],
  PUBLISHED: ["SUPERSEDED", "EXPIRED", "WITHDRAWN"],
  SUPERSEDED: [],
  EXPIRED: [],
  WITHDRAWN: [],
  REJECTED: [],
};

const MUTABLE_STATUSES: ReadonlySet<ContentStatus> = new Set([
  "DRAFT",
  "CHANGES_REQUESTED",
]);

export class InvalidStateTransitionError extends Error {
  readonly statusCode = 409;
  readonly code = "INVALID_STATE_TRANSITION";
  readonly from: ContentStatus;
  readonly to: ContentStatus;

  constructor(from: ContentStatus, to: ContentStatus) {
    super(`Invalid content status transition from ${from} to ${to}`);
    this.name = "InvalidStateTransitionError";
    this.from = from;
    this.to = to;
  }
}

export class ImmutableVersionError extends Error {
  readonly statusCode = 409;
  readonly code = "IMMUTABLE_VERSION";
  readonly status: ContentStatus;

  constructor(status: ContentStatus) {
    super(
      `Content version in status ${status} is immutable and cannot be modified`
    );
    this.name = "ImmutableVersionError";
    this.status = status;
  }
}

export function canTransitionContentStatus(
  from: ContentStatus,
  to: ContentStatus
): boolean {
  const allowed = ALLOWED_TRANSITIONS[from];
  return Array.isArray(allowed) && allowed.includes(to);
}

export function assertValidContentTransition(
  from: ContentStatus,
  to: ContentStatus
): void {
  if (!canTransitionContentStatus(from, to)) {
    throw new InvalidStateTransitionError(from, to);
  }
}

export function assertVersionMutable(status: ContentStatus): void {
  if (!MUTABLE_STATUSES.has(status)) {
    throw new ImmutableVersionError(status);
  }
}

export function computeNextVersionLabel(
  currentLabel: string | null,
  bump: "minor" | "major" = "minor"
): string {
  if (!currentLabel || !currentLabel.trim()) {
    return "1.0";
  }

  const parts = currentLabel.trim().split(".");
  const parsedMajor = Number.parseInt(parts[0] ?? "", 10);
  const parsedMinor = Number.parseInt(parts[1] ?? "0", 10);

  const major = Number.isNaN(parsedMajor) || parsedMajor < 1 ? 1 : parsedMajor;
  const minor = Number.isNaN(parsedMinor) || parsedMinor < 0 ? 0 : parsedMinor;

  if (bump === "major") {
    return `${major + 1}.0`;
  }

  return `${major}.${minor + 1}`;
}
