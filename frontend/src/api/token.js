// 로그인 토큰·내 정보 보관소 (새로고침해도 로그인이 유지되도록 localStorage 사용)
const ACCESS_KEY = "sf_access";
const REFRESH_KEY = "sf_refresh";
const PROFILE_KEY = "sf_profile";

export const tokenStore = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  save({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },

  // "내 정보" API 가 없을 때 대신 쓰는 로그인 사용자 정보 { id, email, nickname? }
  getProfile() {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_KEY));
    } catch {
      return null;
    }
  },
  saveProfile(profile) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  },

  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(PROFILE_KEY);
  },
};

// JWT 가운데 부분(payload)에서 사용자 id 꺼내기. 서명 검증은 서버가 하므로 화면 표시용으로만 사용
export function userIdFromToken(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).user_id ?? null;
  } catch {
    return null;
  }
}
