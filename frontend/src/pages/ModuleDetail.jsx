import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../lib/api";

const LETTERS = ["A", "B", "C", "D"];

function toEmbedUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return "";
  if (url.includes("/embed/")) return url;

  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;

  const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;

  const liveMatch = url.match(/youtube\.com\/live\/([a-zA-Z0-9_-]{6,})/);
  if (liveMatch) return `https://www.youtube.com/embed/${liveMatch[1]}`;

  return url;
}

function getLocalSet(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveLocalId(key, id) {
  if (!id) return;
  const set = getLocalSet(key);
  set.add(String(id));
  localStorage.setItem(key, JSON.stringify([...set]));
}

function normalizeQuestion(q, idx) {
  const opts =
    Array.isArray(q?.options) && q.options.length > 0
      ? q.options.map(String)
      : [q?.option_a, q?.option_b, q?.option_c, q?.option_d]
          .filter((v) => v != null && String(v).trim() !== "")
          .map(String);

  let correctIdx =
    q?.correct_option_index != null ? Number(q.correct_option_index) : -1;
  if (Number.isNaN(correctIdx) || correctIdx < 0) {
    const letter = String(q?.correct_option || "A").trim().toUpperCase();
    correctIdx = LETTERS.indexOf(letter);
    if (correctIdx < 0) correctIdx = 0;
  }

  return {
    id: q?.id ?? idx,
    question_text: String(q?.question_text || q?.question || ""),
    options: opts,
    correct_option_index: correctIdx,
  };
}

export default function ModuleDetail() {
  const params = useParams();
  const navigate = useNavigate();
  const quizSectionRef = useRef(null);
  const moduleId = String(params.id || params.moduleId || "");

  const [mod, setMod] = useState(null);
  const [allModules, setAllModules] = useState([]);
  const [lectures, setLectures] = useState([]);
  const [activeLectureIdx, setActiveLectureIdx] = useState(0);
  const [watchedIds, setWatchedIds] = useState(() =>
    getLocalSet("watched_lectures")
  );

  const [questions, setQuestions] = useState([]);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const [markingWatched, setMarkingWatched] = useState(false);
  const [statusBanner, setStatusBanner] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadModule() {
      if (!moduleId) return;
      setLoading(true);
      setError("");
      setQuizResult(null);
      setSelectedAnswers({});
      setStatusBanner("");
      setActiveLectureIdx(0);

      try {
        const [detailRes, allModsRes, quizRes] = await Promise.all([
          apiRequest(`/modules/${moduleId}`),
          apiRequest("/modules/").catch(() => []),
          apiRequest(`/quiz/${moduleId}`).catch(() => []),
        ]);
        if (!active) return;

        setMod(detailRes);
        const modList = Array.isArray(allModsRes) ? allModsRes : [];
        setAllModules(modList);

        const rawLectures =
          Array.isArray(detailRes?.lectures) && detailRes.lectures.length > 0
            ? detailRes.lectures
            : [
                {
                  id: moduleId,
                  module_id: moduleId,
                  title: detailRes?.title || "Module Lecture",
                  youtube_url:
                    detailRes?.youtube_url || detailRes?.video_url || "",
                  is_watched: Boolean(
                    detailRes?.is_watched || detailRes?.is_completed
                  ),
                },
              ];

        setLectures(rawLectures);

        const localDone = getLocalSet("watched_lectures");
        rawLectures.forEach((l) => {
          if (l?.is_watched || l?.watched || l?.is_completed) {
            localDone.add(String(l.id));
          }
        });
        if (detailRes?.is_watched || detailRes?.is_completed) {
          localDone.add(moduleId);
          rawLectures.forEach((l) => localDone.add(String(l.id)));
        }
        setWatchedIds(localDone);

        const rawQs =
          Array.isArray(detailRes?.questions) && detailRes.questions.length > 0
            ? detailRes.questions
            : Array.isArray(quizRes)
            ? quizRes
            : Array.isArray(quizRes?.questions)
            ? quizRes.questions
            : [];
        setQuestions(rawQs.map(normalizeQuestion));
      } catch (err) {
        if (active) setError(err.message || "Failed to load module details.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadModule();
    return () => {
      active = false;
    };
  }, [moduleId]);

  const activeLecture = lectures[activeLectureIdx] || lectures[0] || null;
  const activeLectureId = String(activeLecture?.id || moduleId);

  const isLectureWatched = (lec) =>
    Boolean(
      lec?.is_watched ||
        lec?.watched ||
        lec?.is_completed ||
        watchedIds.has(String(lec?.id)) ||
        watchedIds.has(moduleId)
    );

  const watchedCount = lectures.filter(isLectureWatched).length;
  const allWatched = lectures.length > 0 && watchedCount === lectures.length;
  const currentWatched = activeLecture ? isLectureWatched(activeLecture) : false;

  const moduleIndex = useMemo(() => {
    const idx = allModules.findIndex((m) => String(m.id) === moduleId);
    return idx >= 0 ? idx : 0;
  }, [allModules, moduleId]);

  const unitNumber =
    Number(mod?.unit_number || mod?.order_index || moduleIndex + 1) || 1;

  const pdfUrl =
    mod?.pdf_url || mod?.notes_url || `/module${unitNumber}_notes.pdf`;

  const nextModule = useMemo(() => {
    if (moduleIndex >= 0 && moduleIndex + 1 < allModules.length) {
      return allModules[moduleIndex + 1];
    }
    return null;
  }, [allModules, moduleIndex]);

  async function handleMarkAsWatched() {
    setMarkingWatched(true);
    setStatusBanner("");
    try {
      await apiRequest(
        `/modules/${moduleId}/lectures/${activeLectureId}/watch`,
        { method: "POST" }
      ).catch(() =>
        apiRequest(`/modules/${moduleId}/watch`, {
          method: "POST",
          body: JSON.stringify({ lecture_id: activeLectureId }),
        })
      );
    } finally {
      saveLocalId("watched_lectures", activeLectureId);
      if (lectures.length <= 1) {
        saveLocalId("watched_lectures", moduleId);
      }

      setWatchedIds((prev) => {
        const next = new Set(prev);
        next.add(activeLectureId);
        if (lectures.length <= 1) next.add(moduleId);
        return next;
      });

      setLectures((prev) =>
        prev.map((l, i) =>
          i === activeLectureIdx
            ? { ...l, is_watched: true, is_completed: true }
            : l
        )
      );

      setMarkingWatched(false);
      setStatusBanner("Lecture marked as watched ✓ — Quiz section unlocked below.");

      if (activeLectureIdx + 1 < lectures.length) {
        setActiveLectureIdx((i) => i + 1);
      } else if (quizSectionRef.current) {
        quizSectionRef.current.scrollIntoView({ behavior: "smooth" });
      }
    }
  }

  async function handleSubmitQuiz(e) {
    e.preventDefault();
    if (questions.length === 0) return;

    setSubmittingQuiz(true);
    setError("");
    try {
      let score = 0;
      const answersPayload = {};

      questions.forEach((q) => {
        const chosen = selectedAnswers[q.id];
        answersPayload[String(q.id)] = chosen;
        if (Number(chosen) === Number(q.correct_option_index)) {
          score += 1;
        }
      });

      const total = questions.length;
      const percentage = Math.round((score / total) * 100);
      const passed = percentage >= 80;

      const apiRes = await apiRequest("/quiz/submit", {
        method: "POST",
        body: JSON.stringify({
          module_id: moduleId,
          answers: answersPayload,
          score,
          total_questions: total,
        }),
      }).catch(() => null);

      const finalScore = apiRes?.score ?? score;
      const finalTotal = apiRes?.total_questions ?? total;
      const finalPct =
        apiRes?.percentage ?? Math.round((finalScore / finalTotal) * 100);
      const finalPassed = apiRes?.passed ?? finalPct >= 80;

      if (finalPassed) {
        saveLocalId("passed_modules", moduleId);
        saveLocalId("watched_lectures", moduleId);
        await apiRequest(`/modules/${moduleId}/complete`, {
          method: "POST",
        }).catch(() => {});
      }

      setQuizResult({
        score: finalScore,
        total: finalTotal,
        percentage: finalPct,
        passed: finalPassed,
      });
    } finally {
      setSubmittingQuiz(false);
    }
  }

  const embedUrl = toEmbedUrl(
    activeLecture?.youtube_url ||
      activeLecture?.video_url ||
      mod?.youtube_url ||
      mod?.video_url ||
      ""
  );

  if (loading) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading module content...
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      {/* Top Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "#eab308",
              letterSpacing: "0.8px",
            }}
          >
            MODULE LECTURES • {watchedCount} / {lectures.length} WATCHED
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            {mod?.title || `Module ${unitNumber}`}
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/modules" className="btn btn-secondary">
            ← All Modules
          </Link>
          <Link to="/help-desk" className="btn">
            Ask AI Help Desk
          </Link>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}
      {statusBanner && (
        <div
          className="card"
          style={{
            borderColor: "rgba(34, 197, 94, 0.5)",
            color: "#86efac",
            padding: "10px 14px",
            marginBottom: "14px",
          }}
        >
          {statusBanner}
        </div>
      )}

      {/* Lecture Pills (if multiple lectures exist) */}
      {lectures.length > 1 && (
        <div
          style={{
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
            marginBottom: "14px",
          }}
        >
          {lectures.map((lec, idx) => {
            const done = isLectureWatched(lec);
            const active = idx === activeLectureIdx;
            return (
              <button
                key={lec.id || idx}
                type="button"
                className="btn btn-secondary"
                style={{
                  borderColor: active
                    ? "#eab308"
                    : done
                    ? "rgba(34, 197, 94, 0.5)"
                    : "rgba(255,255,255,0.14)",
                  color: active ? "#eab308" : done ? "#86efac" : "#e4e4e7",
                  fontSize: "13px",
                }}
                onClick={() => setActiveLectureIdx(idx)}
              >
                {done ? "✓ " : ""}
                {lec.title || `Lecture ${idx + 1}`}
              </button>
            );
          })}
        </div>
      )}

      {/* Video Player + Mark as Watched Bar */}
      <div className="card" style={{ marginBottom: "20px" }}>
        {embedUrl && (
          <div
            style={{
              position: "relative",
              paddingBottom: "56.25%",
              height: 0,
              overflow: "hidden",
              borderRadius: "8px",
              background: "#000000",
              marginBottom: "16px",
            }}
          >
            <iframe
              src={embedUrl}
              title={activeLecture?.title || mod?.title || "Lecture Video"}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                border: 0,
              }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <strong style={{ color: "#ffffff", fontSize: "15px" }}>
              {activeLecture?.title || mod?.title}
            </strong>
            {mod?.description && (
              <p style={{ margin: "4px 0 0 0", color: "#a1a1aa", fontSize: "13px" }}>
                {mod.description}
              </p>
            )}
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn"
              style={{
                background: currentWatched ? "#16a34a" : undefined,
                color: "#ffffff",
              }}
              disabled={markingWatched}
              onClick={handleMarkAsWatched}
            >
              {markingWatched
                ? "Saving..."
                : currentWatched
                ? "Watched ✓"
                : "Mark as Watched ✓"}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                quizSectionRef.current?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Take Quiz ↓
            </button>

            {(allWatched || currentWatched) &&
              (nextModule ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ borderColor: "#eab308", color: "#eab308" }}
                  onClick={() => navigate(`/modules/${nextModule.id}`)}
                >
                  Next Module →
                </button>
              ) : (
                <Link
                  to="/certificate"
                  className="btn btn-secondary"
                  style={{ borderColor: "#eab308", color: "#eab308" }}
                >
                  View Certificate 🎓
                </Link>
              ))}
          </div>
        </div>
      </div>

      {/* Preserved Lecture PDF Notes Section */}
      <div className="card" style={{ marginBottom: "20px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "14px",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div>
            <span
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                color: "#eab308",
                letterSpacing: "0.8px",
              }}
            >
              LECTURE PDF NOTES • DR. KANTE MURALI (DEPT. OF ECE, NECN)
            </span>
            <h3 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
              Unit {unitNumber} Reference Notes (PDF)
            </h3>
          </div>

          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
            style={{ background: "#eab308", color: "#09090b", fontWeight: 700 }}
          >
            Open PDF Fullscreen ↗
          </a>
        </div>

        <iframe
          src={pdfUrl}
          title={`Unit ${unitNumber} Reference Notes`}
          style={{
            width: "100%",
            height: "520px",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "8px",
            background: "#18181b",
          }}
        />
      </div>

      {/* Module Assessment Quiz Section */}
      <div ref={quizSectionRef} className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "14px",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <div>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: "#eab308",
                letterSpacing: "0.8px",
              }}
            >
              MODULE ASSESSMENT QUIZ • PASS SCORE: 80%
            </span>
            <h3 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
              Unit {unitNumber} Knowledge Check ({questions.length} Questions)
            </h3>
          </div>

          {currentWatched && (
            <span className="badge badge-green">Lecture Watched • Quiz Ready ✓</span>
          )}
        </div>

        {questions.length === 0 ? (
          <div>
            <p style={{ color: "#a1a1aa", marginTop: 0 }}>
              No quiz questions are currently configured for this module.
            </p>
            {nextModule ? (
              <button
                type="button"
                className="btn"
                onClick={() => navigate(`/modules/${nextModule.id}`)}
              >
                Continue to Next Module →
              </button>
            ) : (
              <Link to="/certificate" className="btn">
                Claim Your Certificate 🎓
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitQuiz}>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  style={{
                    padding: "14px",
                    borderRadius: "8px",
                    background: "#09090b",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <p style={{ margin: "0 0 10px 0", color: "#ffffff", fontWeight: 600 }}>
                    {idx + 1}. {q.question_text}
                  </p>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {q.options.map((opt, oIdx) => {
                      const checked = Number(selectedAnswers[q.id]) === oIdx;
                      return (
                        <label
                          key={oIdx}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            padding: "8px 12px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            border: checked
                              ? "1px solid #eab308"
                              : "1px solid rgba(255,255,255,0.1)",
                            background: checked
                              ? "rgba(234, 179, 8, 0.12)"
                              : "transparent",
                            color: "#e4e4e7",
                            fontSize: "14px",
                          }}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={checked}
                            onChange={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [q.id]: oIdx,
                              }))
                            }
                          />
                          <span>
                            <strong style={{ color: "#eab308" }}>
                              {LETTERS[oIdx]}.
                            </strong>{" "}
                            {opt}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                marginTop: "18px",
                display: "flex",
                gap: "12px",
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <button type="submit" className="btn" disabled={submittingQuiz}>
                {submittingQuiz ? "Submitting Quiz..." : "Submit Quiz"}
              </button>

              {quizResult && (
                <span
                  className={quizResult.passed ? "badge badge-green" : "badge"}
                  style={{ fontSize: "13px", padding: "6px 12px" }}
                >
                  Score: {quizResult.score}/{quizResult.total} ({quizResult.percentage}%) —{" "}
                  {quizResult.passed ? "Passed ✓" : "Score at least 80% to Pass"}
                </span>
              )}

              {quizResult?.passed &&
                (nextModule ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => navigate(`/modules/${nextModule.id}`)}
                  >
                    Next Module →
                  </button>
                ) : (
                  <Link to="/certificate" className="btn">
                    Claim Your Certificate 🎓
                  </Link>
                ))}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}