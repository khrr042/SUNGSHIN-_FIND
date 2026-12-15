import { useState } from "react";
import { CategoryIcon } from "./CategoryIcon";

// 게시물 사진 (#68)
// 사진이 없거나(image: null) 불러오다 실패하면 물건 종류 아이콘으로 대신 보여줌
export function PostImage({ post, iconSize = 52, className = "" }) {
  // 실패 여부 대신 "불러오기 실패한 주소"를 기억함
  // → 같은 화면에서 사진 주소가 바뀌면(다른 게시물·사진 교체) 자동으로 다시 불러옴
  const [failedSrc, setFailedSrc] = useState(null);
  const broken = failedSrc !== null && failedSrc === post.image;

  if (!post.image || broken) {
    return <CategoryIcon category={post.category} size={iconSize} strokeWidth={iconSize > 40 ? 1.3 : 1.5} />;
  }
  return (
    <img
      src={post.image}
      alt={`${post.title} 사진`}
      className={`post-image ${className}`}
      loading="lazy"
      onError={() => setFailedSrc(post.image)}
    />
  );
}
