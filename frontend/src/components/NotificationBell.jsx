import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { NOTIFICATIONS_CHANGED_EVENT, getUnreadCount } from "../api/notifications";

const POLL_MS = 30_000; // 실시간 푸시가 없어서 30초마다 안 읽은 개수 확인 (#22 문서의 방식)

// 헤더 종 아이콘 + 안 읽은 알림 개수 배지
export function NotificationBell() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();

  useEffect(() => {
    let ignore = false;
    const load = () => {
      if (document.hidden) return; // 다른 탭을 보고 있을 땐 요청 안 함
      getUnreadCount()
        .then((data) => {
          if (!ignore) setCount(data?.unread_count ?? 0);
        })
        .catch(() => {}); // 개수를 못 받아와도 화면은 그대로
    };

    load(); // 처음 + 화면(주소)이 바뀔 때마다
    const timer = setInterval(load, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load); // 알림 화면에서 읽음 처리했을 때
    document.addEventListener("visibilitychange", load); // 다른 탭에 있다가 돌아왔을 때
    return () => {
      ignore = true;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [pathname]);

  const label = count > 0 ? `알림, 안 읽은 알림 ${count}개` : "알림";

  return (
    <Link to="/notifications" className="bell" aria-label={label} title={label}>
      <Bell size={20} strokeWidth={1.8} aria-hidden />
      {count > 0 && <span className="bell__badge">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
