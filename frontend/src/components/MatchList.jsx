import { Link } from "react-router";
import { formatDate } from "../utils/date";
import { PostImage } from "./PostImage";

export const NOTIFY_SCORE = 70; // 백엔드 NOTIFY_THRESHOLD 와 같은 값 (이 이상이면 알림)

// "같은 종류 (지갑) +40" → { label: "같은 종류 (지갑)", points: 40 }
function parseReason(text) {
  const m = text.match(/^(.*?)\s*([+-]\d+)$/);
  return m ? { label: m[1], points: Number(m[2]) } : { label: text, points: 0 };
}

// 매칭 결과 목록 (#24)
// 점수 막대를 근거별로 나눠서 "왜 이 점수인지" 한눈에 보이게 함
// highlightId: 알림을 타고 들어왔을 때 강조할 게시물 id
export function MatchList({ matches, highlightId }) {
  return (
    <ol className="match-list">
      {matches.map(({ post, score, reasons = [] }) => {
        const parts = reasons.map(parseReason);
        const high = score >= NOTIFY_SCORE;
        const highlighted = post.id === highlightId;
        return (
          <li key={post.id}>
            <Link
              to={`/posts/${post.id}`}
              className={`match${highlighted ? " is-highlighted" : ""} match--${post.post_type === "LOST" ? "lost" : "found"}`}
              aria-current={highlighted ? "true" : undefined}
            >
              <span className="match__thumb">
                <PostImage post={post} iconSize={28} />
              </span>

              <span className="match__info">
                {highlighted && <span className="match__flag">알림 받은 내 글</span>}
                <span className="match__title">{post.title}</span>
                <span className="match__sub">
                  {post.location_display}
                  {post.location_detail && ` ${post.location_detail}`}, {formatDate(post.event_date)}
                </span>
              </span>

              <span className="match__score">
                <span className="match__number">
                  {score}
                  <small>점</small>
                </span>
                {high && <span className="match__high">가능성 높음</span>}
              </span>

              {/* 근거별로 나눈 점수 막대 (100점 기준) */}
              <span className="match__bar" aria-hidden>
                {parts
                  .filter((p) => p.points > 0)
                  .map((p) => (
                    <span key={p.label} style={{ width: `${Math.min(p.points, 100)}%` }} />
                  ))}
              </span>
              <span className="match__reasons">
                {parts.map((p) => (
                  <span key={p.label}>
                    {p.label}
                    {p.points !== 0 && <b>{p.points > 0 ? `+${p.points}` : p.points}</b>}
                  </span>
                ))}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
