import { ImagePlus, PackageOpen, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ApiError, errorMessage, fieldErrors } from "../api/errors";
import { IMAGE_TYPES, checkImage, createPost, getPostChoices } from "../api/posts";
import { CategoryIcon } from "../components/CategoryIcon";
import { SelectField } from "../components/SelectField";
import { TextField } from "../components/TextField";
import { todayInputValue } from "../utils/date";
import "../styles/posts.css";

const COPY = {
  LOST: { place: "잃어버린 곳", date: "잃어버린 날", detailHint: "예: 3층 열람실 창가 자리", descHint: "특징, 안에 든 물건, 연락 방법 등" },
  FOUND: { place: "주운 곳", date: "주운 날", detailHint: "예: 1층 정수기 옆", descHint: "지금 어디에 맡겨 두었는지 꼭 적어 주세요" },
};

export function PostFormPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [choices, setChoices] = useState(null);
  const [form, setForm] = useState({
    post_type: searchParams.get("type") === "FOUND" ? "FOUND" : "LOST",
    title: "",
    category: "",
    color: "",
    location: "",
    location_detail: "",
    event_date: todayInputValue(),
    description: "",
  });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [photo, setPhoto] = useState(null); // 선택한 사진 파일 (File)

  // 미리보기용 임시 주소 (blob:...). 사진을 바꾸거나 화면을 나가면 메모리에서 정리
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 파일을 다시 골라도 onChange 가 오도록 비워둠
    if (!file) return;
    const problem = checkImage(file);
    if (problem) {
      // 잘못된 파일은 받지 않음. 이미 고른 사진이 있으면 그 사진이 그대로 올라간다는 걸 같이 알려줌
      setErrors((prev) => ({ ...prev, image: photo ? `${problem} 이전에 고른 사진은 그대로 유지돼요.` : problem }));
      return;
    }
    setErrors((prev) => ({ ...prev, image: undefined }));
    setPhoto(file);
  }

  // 드롭다운 선택지는 백엔드 기준으로 받아옴 (선택지가 바뀌어도 프론트 수정 불필요)
  useEffect(() => {
    getPostChoices()
      .then(setChoices)
      .catch((err) => setNotice(errorMessage(err, "입력 항목을 불러오지 못했어요.")));
  }, []);

  const update = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const copy = COPY[form.post_type];

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setNotice("");
    setSubmitting(true);
    try {
      const created = await createPost(form, photo);
      navigate(`/posts/${created.id}`, { replace: true });
    } catch (err) {
      // 413: 서버(nginx/ingress) 요청 크기 제한에 걸림
      if (err instanceof ApiError && err.status === 413) {
        setErrors({ image: "사진 용량이 너무 커요. 5MB 이하로 올려 주세요." });
        setNotice("입력한 내용을 다시 확인해 주세요.");
        setSubmitting(false);
        return;
      }
      const byField = fieldErrors(err);
      setErrors(byField);
      setNotice(Object.keys(byField).length ? "입력한 내용을 다시 확인해 주세요." : errorMessage(err));
      setSubmitting(false);
    }
  }

  // 주소창에 직접 입력해 들어온 경우엔 "뒤로" 갈 곳이 없으므로 목록으로 보냄
  function cancel() {
    if (location.key === "default") navigate("/");
    else navigate(-1);
  }

  const ready = form.title.trim() && form.category && form.color && form.location && form.event_date;

  return (
    <section className="post-form">
      <h1 className="page__title">물건 등록</h1>
      <p className="page__lead">종류·색상·장소를 정확히 고를수록 비슷한 글을 잘 찾아줘요.</p>

      {notice && (
        <p className="notice notice--error" role="alert">
          {notice}
        </p>
      )}

      <form className="form" onSubmit={handleSubmit} noValidate>
        <fieldset className="form-section">
          <legend className="form-section__title">어떤 글인가요?</legend>
          <div className="option-grid option-grid--2">
            {[
              ["LOST", "물건을 잃어버렸어요", "주운 사람이 볼 수 있게 올려요", Search],
              ["FOUND", "물건을 주웠어요", "주인이 찾을 수 있게 올려요", PackageOpen],
            ].map(([value, title, desc, Icon]) => (
              <label key={value} className={`option option--big option--${value.toLowerCase()}`}>
                <input type="radio" name="post_type" value={value} checked={form.post_type === value} onChange={update("post_type")} />
                <Icon size={28} strokeWidth={1.5} aria-hidden />
                <span className="option__title">{title}</span>
                <span className="option__desc">{desc}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend className="form-section__title">어떤 물건인가요?</legend>
          {errors.category && <p className="field__error">{errors.category}</p>}
          <div className="option-grid">
            {(choices?.category ?? []).map((c) => (
              <label key={c.value} className="option">
                <input type="radio" name="category" value={c.value} checked={form.category === c.value} onChange={update("category")} />
                <CategoryIcon category={c.value} size={28} strokeWidth={1.5} />
                <span className="option__title">{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend className="form-section__title">사진 (선택)</legend>
          {photoUrl ? (
            <div>
              <div className="photo-preview">
                <img src={photoUrl} alt="선택한 사진 미리보기" />
              </div>
              <div className="photo-preview__actions">
                <label className="btn btn--outline btn--sm">
                  다른 사진 고르기
                  <input type="file" accept={IMAGE_TYPES.join(",")} onChange={pickPhoto} className="file-input" />
                </label>
                <button type="button" className="btn btn--sm btn--danger" onClick={() => setPhoto(null)}>
                  사진 빼기
                </button>
              </div>
            </div>
          ) : (
            <label className="photo-picker">
              <input type="file" accept={IMAGE_TYPES.join(",")} onChange={pickPhoto} className="file-input" />
              <ImagePlus size={32} strokeWidth={1.5} aria-hidden />
              <span className="photo-picker__title">물건 사진 올리기</span>
              <span className="photo-picker__hint">jpg, png, webp 파일 5MB 이하. 사진이 있으면 주인이 알아보기 쉬워요.</span>
            </label>
          )}
          {errors.image && <p className="field__error">{errors.image}</p>}
        </fieldset>

        <h2 className="form-section__title">자세한 정보</h2>
        <TextField
          label="제목"
          placeholder={form.post_type === "LOST" ? "예: 검정 반지갑 잃어버렸어요" : "예: 수정관에서 에어팟 케이스 주웠어요"}
          maxLength={100}
          value={form.title}
          onChange={update("title")}
          error={errors.title}
        />

        <div className="form__grid">
          <SelectField label="색상" options={choices?.color ?? []} value={form.color} onChange={update("color")} error={errors.color} />
          <SelectField label={copy.place} options={choices?.location ?? []} value={form.location} onChange={update("location")} error={errors.location} />
          <TextField
            label={copy.date}
            type="date"
            max={todayInputValue()}
            value={form.event_date}
            onChange={update("event_date")}
            error={errors.event_date}
          />
        </div>

        <TextField
          label="자세한 장소 (선택)"
          placeholder={copy.detailHint}
          maxLength={100}
          value={form.location_detail}
          onChange={update("location_detail")}
          error={errors.location_detail}
        />

        <div className="field">
          <label htmlFor="description" className="field__label">
            설명 (선택)
          </label>
          <div className="field__control">
            <textarea
              id="description"
              className="field__input"
              placeholder={copy.descHint}
              value={form.description}
              onChange={update("description")}
            />
          </div>
        </div>

        <div className="form__actions">
          <button type="button" className="btn btn--outline" onClick={cancel}>
            취소
          </button>
          <button className="btn btn--primary" disabled={submitting || !ready}>
            {submitting ? "등록하는 중…" : "등록하기"}
          </button>
        </div>
      </form>
    </section>
  );
}
