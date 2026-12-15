import { PackageOpen, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { errorMessage } from "../api/errors";
import { listNotifications, markAllRead, markRead, notifyNotificationsChanged } from "../api/notifications";
import { timeAgo } from "../utils/date";
import "../styles/notifications.css";

const FILTERS = [
  { key: "all", label: "전체" },
  { key: "unread", label: "안 읽음" },
];

// 매칭 알림 목록 (#24)
// 내 게시물과 70점 이상 비슷한 글이 올라오면 백엔드가 알림을 만들어 줌 (#22)
export function NotificationsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | done | error
  const [error, setError] = useState("");
  const [now, setNow] = useState(0); // "5분 전" 계산 기준 시각 (목록을 받아올 때 갱신)
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    listNotifications({ unread: filter === "unread" })
      .then((data) => {
        if (ignore) return;
        setItems(data);
        setNow(Date.now());
        setStatus("done");
      })
      .catch((err) => {
        if (ignore) return;
        setError(errorMessage(err, "알림을 불러오지 못했어요."));
        setStatus("error");
      });
    return () => {
      ignore = true;
    };
  }, [filter]);

  function changeFilter(key) {
    if (key === filter) return;
    setStatus("loading");
    setFilter(key);
  }

  // 알림을 누르면 읽음 처리하고, 비슷하다는 상대 게시물로 이동
  // 상대 게시물의 "비슷한 게시물"에 내 글이 보이므로 highlight 로 내 글을 강조
  function openNotification(n) {
    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))); // 화면부터 바로 반영
      markRead(n.id)
        .then(notifyNotificationsChanged)
        .catch(() => {}); // 읽음 처리에 실패해도 이동은 함
    }
    navigate(`/posts/${n.other_post.id}?highlight=${n.my_post.id}`);
  }

  async function handleReadAll() {
    setBusy(true);
    try {
      await markAllRead();
      notifyNotificationsChanged();
      setItems((prev) => (filter === "unread" ? [] : prev.map((x) => ({ ...x, is_read: true }))));
    } catch (err) {
      setError(errorMessage(err, "읽음 처리를 하지 못했어요."));
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <section className="notifications">
      <h1 className="page__title">알림</h1>
      <p className="page__lead">내 게시물과 비슷한 물건이 올라오면 알려드려요. 매칭 점수가 70점 이상일 때 알림이 와요.</p>

      <div className="notifications__bar">
        <div className="type-toggle" role="tablist" aria-label="알림 보기">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className="type-toggle__item"
              onClick={() => changeFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--text" onClick={handleReadAll} disabled={busy || unreadCount === 0}>
          모두 읽음으로 표시
        </button>
      </div>

      {status === "loading" && <p className="list-state">불러오는 중</p>}
      {status === "error" && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}

      {status === "done" && items.length === 0 && (
        <div className="list-empty">
          <p className="list-empty__title">{filter === "unread" ? "안 읽은 알림이 없어요." : "아직 알림이 없어요."}</p>
          <p>분실물이나 습득물을 등록해 두면 비슷한 글이 올라올 때 여기에 알려드려요.</p>
          {filter === "all" && (
            <Link to="/posts/new" className="btn btn--outline btn--sm">
              물건 등록하기
            </Link>
          )}
        </div>
      )}

      {status === "done" && items.length > 0 && (
        <ul className="noti-list">
          {items.map((n) => {
            const found = n.other_post.post_type === "FOUND";
            const Icon = found ? PackageOpen : Search;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  className={`noti${n.is_read ? "" : " is-unread"} noti--${found ? "found" : "lost"}`}
                  onClick={() => openNotification(n)}
                >
                  <span className="noti__icon">
                    <Icon size={22} strokeWidth={1.7} aria-hidden />
                  </span>
                  <span className="noti__body">
                    <span className="noti__message">{n.message}</span>
                    <span className="noti__meta">
                      {n.other_post.category_display}, {n.other_post.location_display}
                      <span className="noti__time">{timeAgo(n.created_at, now)}</span>
                    </span>
                    {n.reasons?.length > 0 && (
                      <span className="noti__reasons">
                        {n.reasons.map((r) => (
                          <span key={r}>{r}</span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="noti__score">
                    {n.score}
                    <small>점</small>
                  </span>
                  {!n.is_read && <span className="noti__dot" aria-label="안 읽음" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
