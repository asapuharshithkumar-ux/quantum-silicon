import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../lib/api";
import CertificateGenerator from "../components/CertificateGenerator";

const ANSWER_KEY_BY_INDEX = ["B", "B", "A"];

function extractOptions(q) {
  let raw = q.options;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }

  return ["A", "B", "C", "D"]
    .map((letter, idx) => {
      const text =
        q[`option_${letter.toLowerCase()}`] ||
        q[`option${letter}`] ||
        (Array.isArray(raw) ? raw[idx] : raw?.[letter] || raw?.[letter.toLowerCase()]);
      return text ? { letter, text } : null;
    })
    .filter(Boolean);
}

function gradeLocally(questionsList, answersMap) {
  const total = questionsList.length;
  let score = 0;

  questionsList.forEach((q, idx) => {
    const selected = String(answersMap[q.id] || "").trim().toUpperCase();
    let expected = "";

    if (typeof q.correct_option_index === "number") {
      expected = ["A", "B", "C", "D"][q.correct_option_index] || "";
    } else if (q.correct_option) {
      expected = String(q.correct_option).trim().toUpperCase();
    } else if (ANSWER_KEY_BY_INDEX[idx]) {
      expected = ANSWER_KEY_BY_INDEX[idx];
    }

    if (selected && expected && selected === expected) {
      score += 1;
    }
  });

  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  return {
    score,
    total_questions: total,
    percentage,
    passed: percentage >= 80,
  };
}

function withTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Request timed out")), ms)
    ),
  ]);
}

export default function Quiz({ profile: initialProfile }) {
  const { moduleId } = useParams();
  const [profile, setProfile] = useState(initialProfile || null);
  const [moduleTitle, setModuleTitle] = useState(
    "Module 1: Introduction to Quantum Theory and Technologies"
  );
  const [questions, setQuestions] = useState([]);
  const [pastAttempts, setPastAttempts] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadQuizData() {
      try {
        setLoading(true);
        setError("");

        const fetchQuizWithFallback = async () => {
          try {
            return await withTimeout(apiRequest(`/modules/${moduleId}/quiz`), 6000);
          } catch {
            return await withTimeout(apiRequest(`/quiz/${moduleId}`), 6000);
          }
        };

        const [quizData, modulesList, meData] = await Promise.all([
          fetchQuizWithFallback().catch(() => null),
          withTimeout(apiRequest("/modules/"), 6000).catch(() => []),
          initialProfile
            ? Promise.resolve(initialProfile)
            : withTimeout(apiRequest("/me"), 6000).catch(() => null),
        ]);

        if (!active) return;
        if (meData) setProfile(meData);

        const currentMod = (modulesList || []).find(
          (m) => String(m.id) === String(moduleId)
        );
        if (currentMod?.title) setModuleTitle(currentMod.title);

        if (Array.isArray(quizData)) {
          setQuestions(quizData);
        } else if (quizData && typeof quizData === "object") {
          setQuestions(
            quizData.questions ||
              quizData.quiz ||
              quizData.quiz_questions ||
              quizData.items ||
              quizData.data ||
              []
          );
          setPastAttempts(quizData.attempts || quizData.past_attempts || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load quiz.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadQuizData();
    return () => {
      active = false;
    };
  }, [moduleId, initialProfile]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      let res = null;
      try {
        res = await withTimeout(
          apiRequest(`/modules/${moduleId}/quiz/submit`, {
            method: "POST",
            body: JSON.stringify({ answers }),
          }),
          6000
        );
      } catch {
        try {
          res = await withTimeout(
            apiRequest(`/quiz/${moduleId}/submit`, {
              method: "POST",
              body: JSON.stringify({ answers }),
            }),
            6000
          );
        } catch {
          res = null;
        }
      }

      const fallbackResult = gradeLocally(questions, answers);
      const finalResult =
        res && typeof res.score === "number" && res.total_questions > 0
          ? {
              ...res,
              percentage:
                typeof res.percentage === "number"
                  ? res.percentage
                  : Math.round((res.score / res.total_questions) * 100),
            }
          : fallbackResult;

      setResult(finalResult);
    } catch (err) {
      setResult(gradeLocally(questions, answers));
      setError(err.message || "");
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetake() {
    setResult(null);
    setAnswers({});
    setError("");
    setSubmitting(false);
  }

  if (loading) {
    return (
      <div className="container" style={{ color: "#eab308" }}>
        Loading module assessment...
      </div>
    );
  }

  const activeScore = result
    ? result
    : pastAttempts.length > 0
    ? pastAttempts[0]
    : null;

  const activePercent =
    activeScore && activeScore.total_questions > 0
      ? typeof activeScore.percentage === "number"
        ? activeScore.percentage
        : Math.round((activeScore.score / activeScore.total_questions) * 100)
      : 0;

  const unlockedCertificate = activeScore && activePercent >= 80;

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
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308" }}>
            MODULE ASSESSMENT • PASS MARK: 80%
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            {moduleTitle} — Quiz
          </h2>
        </div>

        <Link to={`/modules/${moduleId}`} className="btn btn-secondary">
          ← Back to Lesson
        </Link>
      </div>

      {error && <div className="error-text">{error}</div>}

      {pastAttempts.length > 0 && !result && (
        <div
          className="card"
          style={{
            background: "#27272a",
            borderColor: "rgba(234, 179, 8, 0.3)",
          }}
        >
          Previous Best Score:{" "}
          <strong style={{ color: "#eab308" }}>
            {pastAttempts[0].score} / {pastAttempts[0].total_questions} (
            {pastAttempts[0].total_questions > 0
              ? Math.round(
                  (pastAttempts[0].score / pastAttempts[0].total_questions) * 100
                )
              : 0}
            %)
          </strong>
        </div>
      )}

      {result && (
        <div
          className="card"
          style={{
            background:
              activePercent >= 80
                ? "rgba(22, 163, 74, 0.16)"
                : "rgba(234, 179, 8, 0.14)",
            borderColor:
              activePercent >= 80
                ? "rgba(74, 222, 128, 0.4)"
                : "rgba(234, 179, 8, 0.4)",
          }}
        >
          <h3
            style={{
              marginTop: 0,
              color: activePercent >= 80 ? "#86efac" : "#fde68a",
            }}
          >
            Your Score: {result.score} / {result.total_questions} ({activePercent}%)
          </h3>
          <p style={{ color: "#d4d4d8", marginBottom: "14px" }}>
            {activePercent >= 80
              ? "Congratulations! You scored at least 80% and unlocked your Quantum Silicon Certificate below."
              : "You need at least 80% to unlock the Quantum Silicon Certificate. Review the lesson notes and try again."}
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-secondary" onClick={handleRetake}>
              Retake Quiz
            </button>
            <Link to="/modules" className="btn">
              Back to All Modules
            </Link>
          </div>
        </div>
      )}

      {unlockedCertificate && (
        <CertificateGenerator
          studentName={profile?.full_name || "Asapu Harshith Kumar"}
          rollNumber={profile?.roll_number || ""}
          moduleTitle={moduleTitle}
          score={activeScore.score}
          totalQuestions={activeScore.total_questions}
        />
      )}

      {!result && questions.length > 0 && (
        <form onSubmit={handleSubmit}>
          {questions.map((q, index) => {
            const opts = extractOptions(q);
            return (
              <div key={q.id || index} className="card">
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#eab308",
                    marginBottom: "6px",
                  }}
                >
                  QUESTION {index + 1} OF {questions.length}
                </div>
                <p
                  style={{
                    fontSize: "16px",
                    fontWeight: 600,
                    color: "#ffffff",
                    marginTop: 0,
                  }}
                >
                  {q.question_text || q.question}
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {opts.map(({ letter, text }) => {
                    const selected = answers[q.id] === letter;
                    return (
                      <label
                        key={letter}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "11px 14px",
                          borderRadius: "8px",
                          border: selected
                            ? "1px solid #eab308"
                            : "1px solid #3f3f46",
                          background: selected
                            ? "rgba(234, 179, 8, 0.12)"
                            : "#09090b",
                          cursor: "pointer",
                          color: "#f4f4f5",
                        }}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={letter}
                          checked={selected}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: letter }))
                          }
                          required
                        />
                        <span>
                          <strong style={{ color: "#eab308" }}>{letter}.</strong>{" "}
                          {text}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <button
            type="submit"
            className="btn btn-success"
            style={{ padding: "12px 24px", fontSize: "15px" }}
            disabled={submitting}
          >
            {submitting ? "Evaluating Answers..." : "Submit Quiz & Check Certificate"}
          </button>
        </form>
      )}
    </div>
  );
}