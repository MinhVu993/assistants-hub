import "server-only";
import crypto from "node:crypto";
import type { FeedbackStatus, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  evaluateAccess,
  ForbiddenError,
  requireAccess,
  type ActorContext,
} from "@/server/authorization/policy-engine";
import { recordAuditLog } from "@/modules/audit/audit.service";

export class FeedbackNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = "NOT_FOUND";

  constructor(message = "Không tìm thấy phiếu phản ánh.") {
    super(message);
    this.name = "FeedbackNotFoundError";
  }
}

export interface FeedbackRequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export interface CreateFeedbackTicketInput {
  category: string;
  subject: string;
  body: string;
  departmentId?: string | null;
}

export interface AddFeedbackReplyInput {
  body: string;
  isInternalNote?: boolean;
}

export interface UpdateFeedbackStatusInput {
  status?: FeedbackStatus;
  assignedToId?: string | null;
  departmentId?: string | null;
}

export interface ListFeedbackQuery {
  status?: FeedbackStatus;
  page?: number;
  pageSize?: number;
}

/**
 * Pure IDOR protection helper:
 * Allows access if the authenticated user is the ticket owner OR has FEEDBACK_MANAGE permission.
 */
export function assertCanAccessFeedbackTicket(
  ticketCreatedById: string,
  sessionUserId: string,
  actor: ActorContext,
): void {
  if (ticketCreatedById === sessionUserId) {
    return;
  }

  const decision = evaluateAccess(actor, PERMISSIONS.FEEDBACK_MANAGE);
  if (decision.allowed) {
    return;
  }

  throw new ForbiddenError("Bạn không có quyền truy cập phiếu phản ánh này.");
}

function generateTicketCode(): string {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FB-${datePart}-${randPart}`;
}

export async function createFeedbackTicket(
  input: CreateFeedbackTicketInput,
  actor: ActorContext,
  meta?: FeedbackRequestMeta,
) {
  const ticketCode = generateTicketCode();

  const ticket = await prisma.feedbackTicket.create({
    data: {
      ticketCode,
      category: input.category.trim(),
      subject: input.subject.trim(),
      body: input.body.trim(),
      status: "OPEN",
      createdById: actor.userId,
      departmentId: input.departmentId ?? null,
    },
  });

  await recordAuditLog({
    actorId: actor.userId,
    action: "feedback.created",
    entityType: "FeedbackTicket",
    entityId: ticket.id,
    afterJson: {
      ticketCode: ticket.ticketCode,
      category: ticket.category,
      subject: ticket.subject,
      status: ticket.status,
    },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
    requestId: meta?.requestId,
  });

  return ticket;
}

export async function listMyFeedbackTickets(
  userId: string,
  query: ListFeedbackQuery = {},
) {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(query.pageSize ?? 20)));

  const where: Prisma.FeedbackTicketWhereInput = {
    createdById: userId,
    ...(query.status ? { status: query.status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.feedbackTicket.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        department: {
          select: { id: true, code: true, name: true },
        },
        _count: {
          select: {
            replies: { where: { isInternalNote: false } },
          },
        },
      },
    }),
    prisma.feedbackTicket.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function listAdminFeedbackTickets(
  query: ListFeedbackQuery,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.FEEDBACK_MANAGE);

  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(query.pageSize ?? 20)));

  const where: Prisma.FeedbackTicketWhereInput = {
    ...(query.status ? { status: query.status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.feedbackTicket.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        createdBy: {
          select: { id: true, displayName: true, employeeCode: true },
        },
        assignedTo: {
          select: { id: true, displayName: true, employeeCode: true },
        },
        department: {
          select: { id: true, code: true, name: true },
        },
        _count: {
          select: { replies: true },
        },
      },
    }),
    prisma.feedbackTicket.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getFeedbackTicketById(
  ticketId: string,
  sessionUserId: string,
  actor: ActorContext,
) {
  const ticket = await prisma.feedbackTicket.findUnique({
    where: { id: ticketId },
    include: {
      createdBy: {
        select: { id: true, displayName: true, employeeCode: true },
      },
      assignedTo: {
        select: { id: true, displayName: true, employeeCode: true },
      },
      department: {
        select: { id: true, code: true, name: true },
      },
      replies: {
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: { id: true, displayName: true, employeeCode: true },
          },
        },
      },
    },
  });

  if (!ticket) {
    throw new FeedbackNotFoundError();
  }

  assertCanAccessFeedbackTicket(ticket.createdById, sessionUserId, actor);

  const isManager = evaluateAccess(actor, PERMISSIONS.FEEDBACK_MANAGE).allowed;
  const visibleReplies = isManager
    ? ticket.replies
    : ticket.replies.filter((reply) => !reply.isInternalNote);

  return {
    ...ticket,
    replies: visibleReplies,
  };
}

export async function addFeedbackReply(
  ticketId: string,
  input: AddFeedbackReplyInput,
  sessionUserId: string,
  actor: ActorContext,
  meta?: FeedbackRequestMeta,
) {
  const ticket = await prisma.feedbackTicket.findUnique({
    where: { id: ticketId },
    select: { id: true, createdById: true, status: true },
  });

  if (!ticket) {
    throw new FeedbackNotFoundError();
  }

  assertCanAccessFeedbackTicket(ticket.createdById, sessionUserId, actor);

  const isManager = evaluateAccess(actor, PERMISSIONS.FEEDBACK_MANAGE).allowed;
  const isInternalNote = isManager ? Boolean(input.isInternalNote) : false;

  const reply = await prisma.feedbackReply.create({
    data: {
      ticketId: ticket.id,
      authorId: sessionUserId,
      body: input.body.trim(),
      isInternalNote,
    },
    include: {
      author: {
        select: { id: true, displayName: true, employeeCode: true },
      },
    },
  });

  await recordAuditLog({
    actorId: sessionUserId,
    action: "feedback.replied",
    entityType: "FeedbackTicket",
    entityId: ticket.id,
    afterJson: {
      replyId: reply.id,
      isInternalNote: reply.isInternalNote,
    },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
    requestId: meta?.requestId,
  });

  return reply;
}

export async function updateFeedbackStatus(
  ticketId: string,
  input: UpdateFeedbackStatusInput,
  actor: ActorContext,
  meta?: FeedbackRequestMeta,
) {
  requireAccess(actor, PERMISSIONS.FEEDBACK_MANAGE);

  const existing = await prisma.feedbackTicket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      status: true,
      assignedToId: true,
      departmentId: true,
    },
  });

  if (!existing) {
    throw new FeedbackNotFoundError();
  }

  const updated = await prisma.feedbackTicket.update({
    where: { id: ticketId },
    data: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.assignedToId !== undefined ? { assignedToId: input.assignedToId } : {}),
      ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
    },
  });

  await recordAuditLog({
    actorId: actor.userId,
    action: "feedback.updated",
    entityType: "FeedbackTicket",
    entityId: updated.id,
    beforeJson: existing,
    afterJson: {
      status: updated.status,
      assignedToId: updated.assignedToId,
      departmentId: updated.departmentId,
    },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
    requestId: meta?.requestId,
  });

  return updated;
}
