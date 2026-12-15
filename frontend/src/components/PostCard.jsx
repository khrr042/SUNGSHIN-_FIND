import { Link } from "react-router";
import { formatDate } from "../utils/date";
import { PostImage } from "./PostImage";

// 게시물 카드 (에어비앤비 숙소 카드 모양)
// 사진이 있으면 사진, 없으면 물건 종류 아이콘 타일. 분실물은 연보라, 습득물은 초록
// (매칭 후보는 MatchList 에서 따로 보여줌)
export function PostCard({ post }) {
  const kind = post.post_type === "LOST" ? "lost" : "found";
  const returned = post.status === "RETURNED";

  return (
    <Link to={`/posts/${post.id}`} className={`card card--${kind}${returned ? " is-returned" : ""}`}>
      <div className="card__media">
        <PostImage post={post} iconSize={52} />
        <span className="card__badge">{post.post_type_display}</span>
        {returned && <span className="card__badge card__badge--done">{post.status_display}</span>}
      </div>
      <div className="card__info">
        <div className="card__row">
          <h3 className="card__title">{post.title}</h3>
          <span className="card__date">{formatDate(post.event_date)}</span>
        </div>
        <p className="card__sub">
          {post.location_display}
          {post.location_detail && ` ${post.location_detail}`}
        </p>
        <p className="card__sub">
          {post.color_display} {post.category_display}
        </p>
      </div>
    </Link>
  );
}
