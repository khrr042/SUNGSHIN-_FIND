import { request } from "./client";

// 게시물 API (#17, #21 백엔드 구현 완료)
// DRF 페이지네이션이 켜지면 { results: [...] } 로 오므로 둘 다 처리
const asList = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

// type: "LOST" | "FOUND" | undefined(전체), mine: true 면 내 게시물만
export async function listPosts({ type, mine } = {}) {
  const params = {};
  if (type) params.type = type;
  if (mine) params.mine = "true";
  return asList(await request("/api/posts/", { params }));
}

export const getPost = (id) => request(`/api/posts/${id}/`);

// 매칭 후보 → [{ post, score, reasons: ["같은 종류 (지갑) +40", ...] }]
export const getPostMatches = (id) => request(`/api/posts/${id}/matches/`);

// 사진(imageFile)이 있으면 multipart/form-data 로, 없으면 JSON 으로 보냄 (#20, #68)
export function createPost(data, imageFile) {
  if (!imageFile) return request("/api/posts/", { method: "POST", body: data });

  const form = new FormData();
  for (const [key, value] of Object.entries(data)) form.append(key, value ?? "");
  form.append("image", imageFile);
  return request("/api/posts/", { method: "POST", body: form });
}

export const deletePost = (id) => request(`/api/posts/${id}/`, { method: "DELETE" });

// 등록 폼 드롭다운 선택지 → { post_type: [{value, label}], category: [...], color, location, status }
export const getPostChoices = () => request("/api/posts/choices/");

// 반환완료 ↔ 진행중 (#23, 작성자만) → 바뀐 게시물
// ⚠️ #23 백엔드가 머지되기 전에는 404/405
export const updatePostStatus = (id, status) =>
  request(`/api/posts/${id}/status/`, { method: "PATCH", body: { status } });

// 사진 업로드 제한 (백엔드 settings.POST_IMAGE_MAX_SIZE / POST_IMAGE_EXTENSIONS 와 같은 값)
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// 올리기 전에 화면에서 먼저 검사 → 문제 없으면 null, 있으면 안내 문구
export function checkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return "jpg, png, webp 사진만 올릴 수 있어요.";
  if (file.size > IMAGE_MAX_BYTES) return "사진은 5MB 이하만 올릴 수 있어요.";
  return null;
}
