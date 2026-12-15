import { request } from "./client";

// 매칭 알림 API (#22, 백엔드 구현 완료) — 로그인한 본인 알림만 옴
const asList = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

// [{ id, message, score, reasons, my_post, other_post, is_read, created_at }]
export async function listNotifications({ unread } = {}) {
  return asList(await request("/api/notifications/", { params: unread ? { unread: "true" } : undefined }));
}

// → { unread_count }
export const getUnreadCount = () => request("/api/notifications/unread-count/");

export const markRead = (id) => request(`/api/notifications/${id}/read/`, { method: "POST" });

export const markAllRead = () => request("/api/notifications/read-all/", { method: "POST" });

// 알림을 읽으면 다른 화면(헤더 종 배지)도 개수를 다시 받아오도록 알리는 신호
export const NOTIFICATIONS_CHANGED_EVENT = "sf:notifications-changed";
export const notifyNotificationsChanged = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
