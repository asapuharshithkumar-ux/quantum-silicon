import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

const OPTION_LABELS = ["A", "B", "C", "D"];

function extractOptions(q) {
  if (Array.isArray(q?.options) && q.options.length > 0) {
    return q.options;
  }
  return [q?.option_a, q?.option_b, q?.option_c, q?.option_d].filter(
    (v) => v !== undefined && v !== null && String(v).trim() !== ""
  );
}

export default function Quiz() {
  const { moduleId } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setResult(null);
    setAnswers({});
    setError("");

    apiRequest(`/modules/${moduleId}/quiz`)
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.questions || [];
        setQuiz({
          module_title: data?.module_title || data?.title || "Module Quiz",
          questions: list,
        });
      })
      .catch((err) => {
        if (active) setError(err.message || "Unable to load module quiz.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [moduleId]);

  function handleSelectOption(questionId, optionIndex) {
    if (result) return;
    setAnswers((prev) => ({
      ...prev,
      [String(questionId)]: optionIndex,
    }));
  }

  async function handleSubmitQuiz(e) {
    e.preventDefault();
    const questions = quiz?.questions || [];
    if (questions.length === 0) return;

    setSubmitting(true);
    setError("");
    try {
      const res = await apiRequest(`/modules/${moduleId}/quiz/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setResult(res);
    } catch (err) {
      setError(err.message || "Failed to submit quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#eab308" }}>
          Loading module quiz...
        </div>
      </div>
    );
  }

  const questions = quiz?.questions || [];

  return (
    <div className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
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
            MODULE ASSESSMENT • PASS MARK: 80%
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            {quiz?.module_title || "Module Quiz"} — Quiz
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to={`/modules/${moduleId}`} className="btn btn-secondary">
            ← Back to Lesson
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
            borderColor: result.passed ? "rgba(34, 197, 94, 0.5)" : "rgba(234, 179, 8, 0.45)",
            marginBottom: "20px",
          }}
        >
          <h3 style={{ marginTop: 0, color: result.passed ? "#86efac" : "#eab308" }}>
            Quiz Score: {result.score} / {result.total_questions} ({result.percentage}%)
          </h3>
          <p style={{ color: "#e4e4e7", marginBottom: "14px" }}>
            {result.passed
              ? "Passed! You have met the 80% requirement for module completion."
              : "Score at least 80% to pass. Review the lecture PDF notes and try again."}
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setResult(null);
                setAnswers({});
              }}
            >
              Retake Quiz
            </button>
            <Link to="/modules" className="btn">
              Back to Modules
            </Link>
          </div>
        </div>
      )}

      {questions.length === 0 ? (
        <div className="card" style={{ color: "#a1a1aa" }}>
          No quiz questions are available for this module yet. Make sure the backend has finished deploying on Render, then refresh this page.
        </div>
      ) : (
        <form onSubmit={handleSubmitQuiz}>
          {questions.map((q, qIdx) => {
            const qid = String(q.id);
            const selectedOpt = answers[qid];
            const opts = extractOptions(q);

            return (
              <div key={qid} className="card" style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#eab308",
                    marginBottom: "6px",
                  }}
                >
                  QUESTION {qIdx + 1} OF {questions.length}
                </div>
                <h4 style={{ margin: "0 0 14px 0", color: "#ffffff", lineHeight: 1.45 }}>
                  {q.question_text || q.question}
                </h4>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {opts.map((optText, oIdx) => {
                    const isPicked = selectedOpt === oIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => handleSelectOption(qid, oIdx)}
                        style={{
                          textAlign: "left",
                          padding: "11px 14px",
                          borderRadius: "8px",
                          border: isPicked
                            ? "1px solid #eab308"
                            : "1px solid rgba(255,255,255,0.12)",
                          background: isPicked ? "rgba(234, 179, 8, 0.14)" : "#09090b",
                          color: "#f4f4f5",
                          cursor: result ? "default" : "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                        }}
                      >
                        <strong style={{ color: "#eab308" }}>
                          {OPTION_LABELS[oIdx] || oIdx + 1}.
                        </strong>
                        <span>{optText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {!result && (
            <button
              type="submit"
              className="btn btn-success"
              disabled={submitting || Object.keys(answers).length < questions.length}
            >
              {submitting ? "Submitting Quiz..." : "Submit Module Quiz"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
function markModuleQuizPassed(moduleId) {
  try {
    const passed = new Set(JSON.parse(localStorage.getItem("passed_modules") || "[]").map(String));
    passed.add(String(moduleId));
    localStorage.setItem("passed_modules", JSON.stringify([...passed]));
  } catch {
    // Ignore storage errors
  }
}