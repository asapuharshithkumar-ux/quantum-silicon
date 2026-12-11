import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../lib/api";

const LETTERS = ["A", "B", "C", "D"];

function getStoredSet(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveStoredId(key, id) {
  try {
    const set = getStoredSet(key);
    set.add(String(id));
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // Ignore storage errors
  }
}

function saveQuizScore(moduleId, scoreData) {
  try {
    const existing = JSON.parse(localStorage.getItem("quiz_scores") || "{}");
    const prev = existing[String(moduleId)];
    const bestPct = Math.max(Number(prev?.percentage ?? 0), Number(scoreData.percentage ?? 0));
    existing[String(moduleId)] = {
      score: scoreData.score,
      total: scoreData.total,
      percentage: bestPct,
      passed: Boolean(prev?.passed || scoreData.passed),
    };
    localStorage.setItem("quiz_scores", JSON.stringify(existing));
  } catch {
    // Ignore storage errors
  }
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
    const rawAns = String(q?.correct_option ?? q?.correct_answer ?? "A").trim();
    const upper = rawAns.toUpperCase();
    if (LETTERS.includes(upper)) {
      correctIdx = LETTERS.indexOf(upper);
    } else {
      const textMatch = opts.findIndex(
        (o) => o.trim().toLowerCase() === rawAns.toLowerCase()
      );
      correctIdx = textMatch >= 0 ? textMatch : 0;
    }
  }

  return {
    id: q?.id ?? idx,
    question_text: String(q?.question_text || q?.question || ""),
    options: opts,
    correct_option_index: correctIdx,
  };
}

export default function Quiz() {
  const { moduleId } = useParams();
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState(null);
  const [allModules, setAllModules] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadQuiz() {
      setLoading(true);
      setError("");
      setResult(null);
      setSelectedAnswers({});

      try {
        const [modRes, quizRes, allModsRes] = await Promise.all([
          apiRequest(`/modules/${moduleId}`).catch(() => null),
          apiRequest(`/quiz/${moduleId}`).catch(() => null),
          apiRequest("/modules/").catch(() => []),
        ]);
        if (!active) return;

        setModuleData(modRes);
        const modList = Array.isArray(allModsRes) ? allModsRes : [];
        setAllModules(modList);

        const rawQuestions =
          Array.isArray(quizRes) && quizRes.length > 0
            ? quizRes
            : Array.isArray(quizRes?.questions) && quizRes.questions.length > 0
            ? quizRes.questions
            : Array.isArray(modRes?.questions)
            ? modRes.questions
            : [];

        setQuestions(rawQuestions.map(normalizeQuestion));
      } catch (err) {
        if (active) setError(err.message || "Failed to load module quiz.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadQuiz();
    return () => {
      active = false;
    };
  }, [moduleId]);

  const nextModule = useMemo(() => {
    const idx = allModules.findIndex((m) => String(m.id) === String(moduleId));
    if (idx >= 0 && idx + 1 < allModules.length) {
      return allModules[idx + 1];
    }
    return null;
  }, [allModules, moduleId]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (questions.length === 0 || submitting) return;

    const unanswered = questions.filter((q) => selectedAnswers[q.id] === undefined);
    if (unanswered.length > 0) {
      setError(`Please answer all ${questions.length} questions before submitting.`);
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      let localScore = 0;
      const answersPayload = {};

      questions.forEach((q) => {
        const chosenIdx = Number(selectedAnswers[q.id]);
        answersPayload[String(q.id)] = chosenIdx;
        if (chosenIdx === Number(q.correct_option_index)) {
          localScore += 1;
        }
      });

      const total = questions.length;
      const localPct = Math.round((localScore / total) * 100);
      const localPassed = localPct >= 80;

      const apiRes = await apiRequest("/quiz/submit", {
        method: "POST",
        body: JSON.stringify({
          module_id: moduleId,
          answers: answersPayload,
          score: localScore,
          total_questions: total,
        }),
      }).catch(() =>
        apiRequest(`/quiz/${moduleId}/submit`, {
          method: "POST",
          body: JSON.stringify({
            answers: answersPayload,
            score: localScore,
            total_questions: total,
          }),
        }).catch(() => null)
      );

      const finalScore = apiRes?.score != null ? Number(apiRes.score) : localScore;
      const finalTotal =
        apiRes?.total_questions != null ? Number(apiRes.total_questions) : total;
      const finalPct =
        apiRes?.percentage != null
          ? Number(apiRes.percentage)
          : finalTotal > 0
          ? Math.round((finalScore / finalTotal) * 100)
          : localPct;
      const finalPassed =
        apiRes?.passed !== undefined ? Boolean(apiRes.passed) : finalPct >= 80;

      saveQuizScore(moduleId, {
        score: finalScore,
        total: finalTotal,
        percentage: finalPct,
        passed: finalPassed,
      });

      if (finalPassed) {
        saveStoredId("passed_modules", moduleId);
        saveStoredId("viewed_modules", moduleId);
        await apiRequest(`/modules/${moduleId}/complete`, {
          method: "POST",
        }).catch(() => {});
      }

      setResult({
        score: finalScore,
        total: finalTotal,
        percentage: finalPct,
        passed: finalPassed,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading assessment questions...
        </div>
      </div>
    );
  }

  const unitNum = moduleData?.unit_number || moduleData?.order_index || moduleId;

  return (
    <div className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "18px",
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
            UNIT {unitNum} • MODULE ASSESSMENT (80% TO PASS)
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            {moduleData?.title || `Module ${unitNum} Quiz`}
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to={`/modules/${moduleId}`} className="btn btn-secondary">
            ← Back to Lecture
          </Link>
          <Link to="/modules" className="btn btn-secondary">
            All Modules
          </Link>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      {result && (
        <div
          className="card"
          style={{
            marginBottom: "20px",
            borderColor: result.passed
              ? "rgba(34, 197, 94, 0.55)"
              : "rgba(239, 68, 68, 0.5)",
            background: result.passed
              ? "rgba(34, 197, 94, 0.08)"
              : "rgba(239, 68, 68, 0.08)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "14px",
            }}
          >
            <div>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: result.passed ? "#4ade80" : "#f87171",
                  letterSpacing: "0.8px",
                }}
              >
                {result.passed ? "MODULE COMPLETED ✓" : "QUIZ NOT PASSED"}
              </span>
              <h3 style={{ margin: "4px 0", color: "#ffffff" }}>
                Your Score: {result.score} / {result.total} ({result.percentage}%)
              </h3>
              <p style={{ margin: 0, color: "#d4d4d8", fontSize: "13.5px" }}>
                {result.passed
                  ? "Congratulations! This module is now marked as 100% Completed on your dashboard."
                  : "You need at least 80% to complete this module. Review the questions below and try again."}
              </p>
            </div>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {result.passed ? (
                <>
                  {nextModule ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => navigate(`/modules/${nextModule.id}`)}
                    >
                      Continue to Unit {nextModule.unit_number || ""} →
                    </button>
                  ) : (
                    <Link to="/certificate" className="btn">
                      View Certificate 🎓
                    </Link>
                  )}
                  <Link to="/modules" className="btn btn-secondary">
                    Course Dashboard
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setResult(null);
                    setSelectedAnswers({});
                  }}
                >
                  Retake Quiz
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {questions.length === 0 ? (
        <div className="card">
          <p style={{ color: "#a1a1aa", marginTop: 0 }}>
            No quiz questions found for this module.
          </p>
          <Link to="/modules" className="btn">
            Back to Modules
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {questions.map((q, idx) => (
              <div key={q.id} className="card">
                <p
                  style={{
                    margin: "0 0 12px 0",
                    color: "#ffffff",
                    fontWeight: 600,
                    fontSize: "15px",
                  }}
                >
                  {idx + 1}. {q.question_text}
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {q.options.map((opt, oIdx) => {
                    const checked = Number(selectedAnswers[q.id]) === oIdx;
                    const isCorrectOpt = Number(q.correct_option_index) === oIdx;

                    let borderColor = checked
                      ? "#eab308"
                      : "rgba(255, 255, 255, 0.1)";
                    let bg = checked ? "rgba(234, 179, 8, 0.12)" : "transparent";

                    if (result) {
                      if (isCorrectOpt) {
                        borderColor = "rgba(34, 197, 94, 0.65)";
                        bg = "rgba(34, 197, 94, 0.14)";
                      } else if (checked && !isCorrectOpt) {
                        borderColor = "rgba(239, 68, 68, 0.65)";
                        bg = "rgba(239, 68, 68, 0.14)";
                      }
                    }

                    return (
                      <label
                        key={oIdx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "10px 12px",
                          borderRadius: "8px",
                          cursor: result ? "default" : "pointer",
                          border: `1px solid ${borderColor}`,
                          background: bg,
                          color: "#e4e4e7",
                          fontSize: "14px",
                        }}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          disabled={Boolean(result)}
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

          {!result && (
            <div style={{ marginTop: "20px", display: "flex", gap: "12px" }}>
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? "Submitting Quiz..." : "Submit Quiz"}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}