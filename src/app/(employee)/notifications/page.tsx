import { redirect } from "next/navigation";
import { getCurrentSession } from "@/server/auth/session";
import { listUserNotifications } from "@/modules/notifications/notification.service";
import { NotificationsClient } from "./_components/notifications-client";

export const metadata = {
  title: "Hộp thư thông báo | Cổng thông tin nhân viên",
};

export default async function EmployeeNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const sp = await searchParams;
  const unreadOnly = sp.filter === "unread";
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const result = await listUserNotifications(session.userId, {
    unreadOnly,
    page,
    pageSize: 20,
  });

  const initialItems = result.items.map((item) => ({
    id: item.id,
    type: item.type,
    title: item.title,
    body: item.body,
    targetType: item.targetType,
    targetId: item.targetId,
    readAt: item.readAt ? item.readAt.toISOString() : null,
    createdAt: item.createdAt.toISOString(),
  }));

  return (
    <NotificationsClient
      initialItems={initialItems}
      initialUnreadCount={result.unreadCount}
      unreadOnly={unreadOnly}
      pagination={result.pagination}
    />
  );
}
