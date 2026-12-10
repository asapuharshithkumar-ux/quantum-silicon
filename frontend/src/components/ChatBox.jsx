import { useState } from "react";
import { apiRequest } from "../lib/api";

export default function ChatBox({ moduleId, doubts, onDoubtCreated, onDoubtEscalated }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [escalatingId, setEscalatingId] = useState(null);
  const [error, setError] = useState("");

  async function handleAsk(e) {
    e.preventDefault();
    if (!question.trim() || !moduleId) return;
    setLoading(true);
    setError("");
    try {
      const created = await apiRequest("/doubts/ask", {
        method: "POST",
        body: JSON.stringify({ module_id: moduleId, question: question.trim() }),
      });
      setQuestion("");
      onDoubtCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleEscalate(doubtId) {
    setEscalatingId(doubtId);
    setError("");
    try {
      const updated = await apiRequest(`/doubts/${doubtId}/escalate`, { method: "POST" });
      onDoubtEscalated(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setEscalatingId(null);
    }
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>AI Help Desk (Answers from Module Notes)</h3>
      <form onSubmit={handleAsk}>
        <textarea
          className="textarea"
          rows={3}
          placeholder="Type your doubt about this module..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button className="btn" type="submit" disabled={loading || !question.trim()}>
          {loading ? "Searching Notes..." : "Ask AI"}
        </button>
      </form>

      {error && <p className="error-text">{error}</p>}

      <div style={{ marginTop: "20px" }}>
        {doubts.length === 0 && <p style={{ color: "#64748b" }}>No doubts asked yet for this module.</p>}

        {doubts.map((d) => (
          <div key={d.id} style={{ borderTop: "1px solid #e2e8f0", paddingTop: "14px", marginTop: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Q: {d.question}</strong>
              <span
                className={`badge ${
                  d.status === "hod_replied"
                    ? "badge-green"
                    : d.status === "escalated"
                    ? "badge-amber"
                    : ""
                }`}
              >
                {d.status === "hod_replied"
                  ? "HOD Replied"
                  : d.status === "escalated"
                  ? "Sent to HOD"
                  : "AI Answered"}
              </span>
            </div>

            <p style={{ margin: "8px 0", lineHeight: 1.5 }}>{d.ai_answer}</p>

            {d.cited_pages && d.cited_pages.length > 0 && (
              <div style={{ marginBottom: "8px" }}>
                {d.cited_pages.map((p) => (
                  <span key={p} className="badge" style={{ marginRight: "6px" }}>
                    Page {p}
                  </span>
                ))}
              </div>
            )}

            {d.hod_reply && (
  <div style={{ background: "rgba(22, 163, 74, 0.16)", border: "1px solid rgba(74, 222, 128, 0.35)", color: "#dcfce7", padding: "12px", borderRadius: "8px", marginTop: "10px" }}>
    <strong style={{ color: "#86efac" }}>HOD Reply:</strong> {d.hod_reply}
  </div>
)}

            {d.status === "ai_answered" && (
              <button
                className="btn btn-secondary"
                style={{ marginTop: "8px" }}
                disabled={escalatingId === d.id}
                onClick={() => handleEscalate(d.id)}
              >
                {escalatingId === d.id ? "Sending..." : "Still have a doubt? Ask the HOD"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}