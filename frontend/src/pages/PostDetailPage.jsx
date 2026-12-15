import { CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, MapPin, Palette } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ApiError, errorMessage } from "../api/errors";
import { deletePost, getPost, getPostMatches, updatePostStatus } from "../api/posts";
import { CategoryIcon } from "../components/CategoryIcon";
import { MatchList, NOTIFY_SCORE } from "../components/MatchList";
import { PostImage } from "../components/PostImage";
import { formatDate } from "../utils/date";
import "../styles/posts.css";

export function PostDetailPage() {
  const { id } = useParams(); // 주소 /posts/:id 의 id 값
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // 알림에서 들어오면 ?highlight=내 게시물 id → 매칭 결과에서 그 글을 강조
  const highlightId = Number(searchParams.get("highlight")) || null;

  const [post, setPost] = useState(null);
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  // 비슷한 게시물 카드를 눌러 다른 게시물로 오면 맨 위부터 보이게
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    let ignore = false;
    // 게시물과 매칭 후보를 동시에 요청
    Promise.all([getPost(id), getPostMatches(id).catch(() => [])])
      .then(([postData, matchData]) => {
        if (ignore) return;
        setPost(postData);
        setMatches(matchData);
      })
      .catch((err) => {
        if (!ignore) setError(errorMessage(err, "게시물을 불러오지 못했어요."));
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  // 알림을 타고 왔으면 데이터가 그려진 뒤 매칭 결과로 스크롤
  useEffect(() => {
    if (highlightId && matches.some((m) => m.post.id === highlightId)) {
      document.getElementById("matches")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [highlightId, matches]);

  // 반환완료 ↔ 진행중 (#23). 반환완료면 백엔드가 매칭 후보·알림을 지우므로 매칭도 다시 받아옴
  async function handleStatus(nextStatus) {
    if (changingStatus) return;
    const message =
      nextStatus === "RETURNED"
        ? "물건이 주인에게 돌아갔나요? 반환 완료로 바꾸면 비슷한 게시물 추천과 알림에서 빠져요."
        : "다시 진행중으로 바꿀까요? 비슷한 게시물을 다시 찾아드려요.";
    if (!window.confirm(message)) return;
    setError("");
    setChangingStatus(true);
    try {
      const updated = await updatePostStatus(id, nextStatus);
      setPost(updated);
      setMatches(await getPostMatches(id).catch(() => []));
    } catch (err) {
      const notReady = err instanceof ApiError && (err.status === 404 || err.status === 405);
      setError(notReady ? "반환 처리 기능이 아직 서버에 준비되지 않았어요." : errorMessage(err, "상태를 바꾸지 못했어요."));
    } finally {
      setChangingStatus(false);
    }
  }

  async function handleDelete() {
    if (deleting) return; // 두 번 눌러 삭제 요청이 중복으로 가는 것 방지
    if (!window.confirm("이 게시물을 삭제할까요? 삭제하면 되돌릴 수 없어요.")) return;
    setError("");
    setDeleting(true);
    try {
      await deletePost(id);
      navigate(`/?type=${post.post_type}`, { replace: true }); // 삭제한 글이 있던 목록으로
    } catch (err) {
      setError(errorMessage(err, "삭제하지 못했어요."));
      setDeleting(false);
    }
  }

  if (error && !post) {
    return (
      <section>
        <p className="notice notice--error" role="alert">
          {error}
        </p>
        <Link to="/" className="btn btn--outline btn--sm">
          목록으로 돌아가기
        </Link>
      </section>
    );
  }
  if (!post) return <p className="list-state">불러오는 중</p>;

  const lost = post.post_type === "LOST";
  const kind = lost ? "lost" : "found";
  const other = lost ? "습득물" : "분실물";
  const returned = post.status === "RETURNED";
  const highCount = matches.filter((m) => m.score >= NOTIFY_SCORE).length;

  const facts = [
    { icon: <CategoryIcon category={post.category} size={24} />, label: "물건 종류", value: post.category_display },
    { icon: <Palette size={24} strokeWidth={1.6} aria-hidden />, label: "색상", value: post.color_display },
    {
      icon: <MapPin size={24} strokeWidth={1.6} aria-hidden />,
      label: lost ? "잃어버린 곳" : "주운 곳",
      value: post.location_display,
      sub: post.location_detail,
    },
    { icon: <CalendarDays size={24} strokeWidth={1.6} aria-hidden />, label: lost ? "잃어버린 날" : "주운 날", value: formatDate(post.event_date) },
  ];

  return (
    <article className="detail">
      <Link to={`/?type=${post.post_type}`} className="back-link">
        <ChevronLeft size={18} aria-hidden />
        {post.post_type_display} 목록
      </Link>

      <h1 className="detail__title">{post.title}</h1>
      <p className="detail__subline">
        <span className={`chip chip--${kind}`}>{post.post_type_display}</span>
        <span className={`chip ${returned ? "chip--done" : "chip--open"}`}>{post.status_display}</span>
        <span>
          {post.location_display}
          {post.location_detail && ` ${post.location_detail}`}
        </span>
      </p>

      <div className={`detail__media detail__media--${kind}${post.image ? " has-image" : ""}`}>
        <PostImage post={post} iconSize={96} />
      </div>

      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}

      <div className="detail__layout">
        <div className="detail__main">
          <section className="detail__section">
            <h2 className="detail__heading">물건 정보</h2>
            <ul className="facts">
              {facts.map((f) => (
                <li key={f.label} className="facts__item">
                  <span className="facts__icon">{f.icon}</span>
                  <span>
                    <span className="facts__label">{f.label}</span>
                    <span className="facts__value">
                      {f.value}
                      {f.sub && <span className="facts__sub">{f.sub}</span>}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="detail__section">
            <h2 className="detail__heading">설명</h2>
            <p className="detail__desc">{post.description || "작성자가 남긴 설명이 없어요."}</p>
          </section>
        </div>

        {/* 오른쪽 요약 카드: 스크롤해도 따라옴 (에어비앤비 예약 카드 자리) */}
        <aside className="summary-card">
          <div className="summary-card__author">
            <span className="account-pill__avatar" aria-hidden>
              {(post.author || "?").slice(0, 1)}
            </span>
            <span>
              <strong>{post.author}</strong>
              <span className="summary-card__meta">{formatDate(post.created_at)}에 올렸어요</span>
            </span>
          </div>
          {/* 넓은 화면에서만 보이는 바로가기 (좁은 화면은 바로 아래가 매칭 결과라 숨김) */}
          {!returned && (
            <a href="#matches" className="summary-card__match">
              <span>
                비슷한 {other} <strong>{matches.length}</strong>건
                {highCount > 0 && <span className="summary-card__high">가능성 높음 {highCount}건</span>}
              </span>
              <ChevronDown size={18} aria-hidden />
            </a>
          )}
          {post.is_mine && (
            <div className="status-switch">
              {returned ? (
                <>
                  <p className="status-switch__hint">반환 완료된 게시물이에요.</p>
                  <button
                    type="button"
                    className="btn btn--outline btn--block"
                    onClick={() => handleStatus("OPEN")}
                    disabled={changingStatus}
                  >
                    {changingStatus ? "바꾸는 중…" : "다시 진행중으로"}
                  </button>
                </>
              ) : (
                <>
                  <p className="status-switch__hint">{lost ? "물건을 찾았다면" : "주인에게 돌려줬다면"} 반환 완료로 바꿔 주세요.</p>
                  <button
                    type="button"
                    className="btn btn--outline btn--block"
                    onClick={() => handleStatus("RETURNED")}
                    disabled={changingStatus}
                  >
                    <CheckCircle2 size={18} aria-hidden />
                    {changingStatus ? "바꾸는 중…" : "반환 완료로 표시"}
                  </button>
                </>
              )}
              <button type="button" className="btn btn--danger btn--block" onClick={handleDelete} disabled={deleting}>
                {deleting ? "삭제하는 중…" : "게시물 삭제"}
              </button>
            </div>
          )}
        </aside>
      </div>

      <section id="matches" className="matches">
        <h2 className="detail__heading">매칭 결과</h2>
        <p className="matches__lead">
          이 글과 비슷한 {other}이에요. 물건 종류·색상·장소·날짜가 가까울수록 점수가 높고, {NOTIFY_SCORE}점 이상이면 양쪽 모두에게
          알림이 가요.
        </p>
        {returned ? (
          <div className="list-empty">
            <p className="list-empty__title">반환 완료된 게시물은 매칭하지 않아요.</p>
            <p>다시 찾아야 한다면 진행중으로 바꿔 주세요.</p>
          </div>
        ) : matches.length === 0 ? (
          <div className="list-empty">
            <p className="list-empty__title">아직 비슷한 {other}이 없어요.</p>
            <p>비슷한 글이 올라오면 알림으로 알려드려요.</p>
          </div>
        ) : (
          <MatchList matches={matches} highlightId={highlightId} />
        )}
      </section>
    </article>
  );
}
