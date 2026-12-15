import { request } from "./client";

// 회원가입(#14)·이메일 인증(#15)·로그인(#16)은 백엔드 구현 주소
// "내 정보"(/me/)만 아직 백엔드에 없음 → AuthProvider 에서 없을 때도 동작하도록 처리
// 주소나 필드 이름이 바뀌면 이 파일만 고치면 됨

// 학교 이메일로 인증 코드 발송
export const sendEmailCode = (email) =>
  request("/api/users/email/send-code/", { method: "POST", body: { email }, auth: false });

// 인증 코드 확인
export const verifyEmailCode = (email, code) =>
  request("/api/users/email/verify-code/", { method: "POST", body: { email, code }, auth: false });

// 회원가입 (#14 구현됨) → { id, email, nickname, created_at }
export const signup = ({ email, nickname, password, passwordConfirm }) =>
  request("/api/users/signup/", {
    method: "POST",
    body: { email, nickname, password, password_confirm: passwordConfirm },
    auth: false,
  });

// 로그인 (#16, simplejwt) → { access, refresh }
export const login = (email, password) =>
  request("/api/users/login/", { method: "POST", body: { email, password }, auth: false });

// 내 정보 → { id, email, nickname }  ⚠️ 백엔드 미구현 (404)
export const getMe = () => request("/api/users/me/");
