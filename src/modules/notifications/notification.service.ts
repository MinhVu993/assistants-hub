import "server-only";
import { prisma } from "@/server/db/prisma";
import { ForbiddenError } from "@/server/authorization/policy-engine";

export class NotificationNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = "NOT_FOUND";

  constructor(message = "Không tìm thấy thông báo.") {
    super(message);
    this.name = "NotificationNotFoundError";
  }
}

export interface ListNotificationsQuery {
  unreadOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listUserNotifications(
  userId: string,
  query: ListNotificationsQuery = {},
) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const where = {
    userId,
    ...(query.unreadOnly ? { readAt: null } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        targetType: true,
        targetId: true,
        readAt: true,
        createdAt: true,
        expiresAt: true,
      },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: {
        userId,
        readAt: null,
      },
    }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: {
      userId,
      readAt: null,
    },
  });
}

export async function markNotificationRead(notificationId: string, userId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: {
      id: true,
      userId: true,
      readAt: true,
    },
  });

  if (!notification) {
    throw new NotificationNotFoundError();
  }

  if (notification.userId !== userId) {
    throw new ForbiddenError("Bạn không có quyền thao tác trên thông báo này.");
  }

  if (notification.readAt) {
    return notification;
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { readAt: new Date() },
    select: {
      id: true,
      userId: true,
      readAt: true,
    },
  });
}

export async function markAllNotificationsRead(userId: string) {
  const now = new Date();
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
    },
    data: {
      readAt: now,
    },
  });

  return {
    updatedCount: result.count,
    readAt: now,
  };
}
