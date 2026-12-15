import { ApiError } from "./errors";
import { tokenStore } from "./token";

// 비워두면 같은 도메인의 /api/... 로 요청 (배포 환경: Ingress가 /api → 백엔드로 라우팅)
// 다른 서버를 직접 호출하고 싶을 때만 .env 에 주소를 넣으세요. 예) http://34.64.211.204
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

/**
 * 모든 API 호출이 거쳐가는 함수
 * - JSON 으로 주고받기 (body 가 FormData 면 파일 업로드용 multipart 로 보냄)
 * - 로그인 상태면 Authorization 헤더에 토큰 자동 첨부 (auth: false 면 안 붙임)
 * - access 토큰이 만료(401)되면 refresh 토큰으로 새로 받아서 한 번 더 시도
 * - 실패하면 ApiError 를 던짐 → 화면에서 try/catch 로 처리
 */
export async function request(path, { method = "GET", body, params, auth = true } = {}) {
  const url = path + (params ? `?${new URLSearchParams(params)}` : "");
  // 로그인·회원가입처럼 토큰이 필요 없는 요청에 만료된 토큰을 붙이면 401 이 나서 막힘 → 아예 안 붙임
  const token = auth ? tokenStore.getAccess() : null;

  try {
    return await send(method, url, body, token);
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401 || !token) throw err;
    // access 토큰 만료 → 새로 받아서 재시도. refresh 도 만료됐으면 로그아웃
    if (await refreshAccessToken()) {
      try {
        return await send(method, url, body, tokenStore.getAccess());
      } catch (retryErr) {
        if (retryErr instanceof ApiError && retryErr.status === 401) expireSession();
        throw retryErr;
      }
    }
    expireSession();
    throw err;
  }
}

// 실제로 한 번 요청을 보내는 부분
async function send(method, url, body, token) {
  if (USE_MOCK) {
    // mock 모드일 때만 불러옴 → 배포용 빌드에는 가짜 서버 코드가 들어가지 않음
    const { mockRequest } = await import("./mock");
    return mockRequest(method, url, body, token);
  }

  // FormData(사진 업로드)는 Content-Type 을 직접 정하면 안 됨
  // → 브라우저가 파일 경계(boundary)를 넣은 multipart/form-data 로 알아서 채워줌
  const isForm = body instanceof FormData;
  const headers = isForm ? {} : { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${url}`, {
    method,
    headers,
    body: body === undefined || isForm ? body : JSON.stringify(body),
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text; // HTML 에러 페이지 등 JSON 이 아닌 응답
  }

  if (!res.ok) {
    const retryAfter = Number(res.headers.get("Retry-After")) || null;
    throw new ApiError(res.status, data, { retryAfter });
  }
  return data;
}

// 여러 요청이 동시에 401 을 받아도 refresh 요청은 한 번만 보내도록 진행 중인 요청을 공유
let refreshing = null;
function refreshAccessToken() {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = send("POST", "/api/users/token/refresh/", { refresh }, null)
      .then((data) => {
        tokenStore.save(data); // { access } (설정에 따라 refresh 도 새로 옴)
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// 다시 로그인해야 하는 상태 → 저장된 토큰을 지우고 AuthProvider 에 알림 → 화면도 로그아웃 상태로
export const SESSION_EXPIRED_EVENT = "sf:session-expired";
function expireSession() {
  tokenStore.clear();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export const getHealth = () => request("/api/health");
