import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

export default function Quiz() {
  const { moduleId } = useParams();
  const [questions, setQuestions] = useState([]);
  const [pastAttempts, setPastAttempts] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest(`/quiz/${moduleId}`)
      .then((res) => {
        setQuestions(res.questions || []);
        setPastAttempts(res.past_attempts || []);
      })
      .catch((err) => setError(err.message));
  }, [moduleId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await apiRequest(`/quiz/${moduleId}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      });
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <div className="container">
        <p className="error-text">{error}</p>
        <Link to={`/modules/${moduleId}`} className="btn">
          Return to Lesson
        </Link>
      </div>
    );
  }

  return (
    <div className="container">
      <Link to={`/modules/${moduleId}`} style={{ color: "#2563eb", textDecoration: "none" }}>
        ← Back to Lesson
      </Link>
      <h2>Module Quiz</h2>

      {pastAttempts.length > 0 && !result && (
        <div className="card" style={{ background: "#f1f5f9" }}>
          Previous Score: <strong>{pastAttempts[0].score} / {pastAttempts[0].total_questions}</strong>
        </div>
      )}

      {result && (
        <div className="card" style={{ background: "#f0fdf4", borderColor: "#86efac" }}>
          <h3 style={{ marginTop: 0 }}>
            Your Score: {result.score} / {result.total_questions}
          </h3>
          <Link to="/modules" className="btn">
            Back to All Modules
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {questions.map((q, idx) => (
          <div key={q.id} className="card">
            <p style={{ fontWeight: 600, marginTop: 0 }}>
              {idx + 1}. {q.question_text}
            </p>

            {q.options.map((opt, optIdx) => (
              <label key={optIdx} style={{ display: "block", marginBottom: "8px", cursor: "pointer" }}>
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[q.id] === optIdx}
                  onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                  required
                  style={{ marginRight: "8px" }}
                />
                {opt}
              </label>
            ))}
          </div>
        ))}

        {questions.length > 0 && (
          <button className="btn btn-success" type="submit" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Quiz"}
          </button>
        )}
      </form>
    </div>
  );
}