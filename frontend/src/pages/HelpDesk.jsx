import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

async function requestWithFallback(primaryPath, fallbackPath, options) {
  try {
    return await apiRequest(primaryPath, options);
  } catch (err) {
    if (String(err?.message || "").toLowerCase().includes("not found")) {
      return await apiRequest(fallbackPath, options);
    }
    throw err;
  }
}

export default function HelpDesk() {
  const [modules, setModules] = useState([]);
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [question, setQuestion] = useState("");
  const [doubts, setDoubts] = useState([]);
  const [latestResponse, setLatestResponse] = useState(null);
  const [asking, setAsking] = useState(false);
  const [escalatingId, setEscalatingId] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/modules/")
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setModules(list);
        if (list.length > 0) setSelectedModuleId(String(list[0].id));
      })
      .catch(() => {});

    loadDoubts();
  }, []);

  function loadDoubts() {
    requestWithFallback("/help-desk/my", "/doubts/my")
      .then((data) => {
        if (Array.isArray(data)) setDoubts(data);
      })
      .catch(() => {});
  }

  async function handleAskGemini(e, escalateDirectly = false) {
    if (e) e.preventDefault();
    if (!question.trim()) return;

    setAsking(true);
    setError("");
    setStatusMsg("");

    const chosenMod = modules.find((m) => String(m.id) === String(selectedModuleId));
    const reqOptions = {
      method: "POST",
      body: JSON.stringify({
        module_id: selectedModuleId || null,
        module_title: chosenMod?.title || "Quantum Technologies",
        question: question.trim(),
        is_escalated: escalateDirectly,
      }),
    };

    try {
      const res = await requestWithFallback("/help-desk/ask", "/doubts/ask", reqOptions);

      setLatestResponse(res);
      setQuestion("");
      if (escalateDirectly) {
        setStatusMsg(
          res.email_sent
            ? "Sent to Gemini AI and escalated to HOD via email ✓"
            : "Escalated to HOD dashboard ✓"
        );
      }
      loadDoubts();
    } catch (err) {
      setError(err.message || "Failed to get answer from Gemini AI.");
    } finally {
      setAsking(false);
    }
  }

  async function handleEscalateExisting(doubtId) {
    if (!doubtId) return;
    setEscalatingId(doubtId);
    setError("");
    setStatusMsg("");

    try {
      const res = await requestWithFallback(
        `/help-desk/${doubtId}/escalate`,
        `/doubts/${doubtId}/escalate`,
        { method: "POST" }
      );
      setStatusMsg(
        res.email_sent
          ? "Doubt escalated and email alert sent to HOD ✓"
          : "Doubt escalated to HOD dashboard ✓"
      );
      if (latestResponse && String(latestResponse.id) === String(doubtId)) {
        setLatestResponse((prev) => ({ ...prev, is_escalated: true }));
      }
      loadDoubts();
    } catch (err) {
      setError(err.message || "Could not escalate doubt.");
    } finally {
      setEscalatingId(null);
    }
  }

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
            POWERED BY GOOGLE GEMINI • JNTUA ECE SYLLABUS GROUNDED
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            AI Academic Help Desk
          </h2>
        </div>

        <Link to="/modules" className="btn btn-secondary">
          ← Back to Modules
        </Link>
      </div>

      {error && <div className="error-text">{error}</div>}
      {statusMsg && (
        <div
          className="card"
          style={{
            borderColor: "rgba(34, 197, 94, 0.5)",
            color: "#86efac",
            marginBottom: "16px",
            padding: "12px 16px",
          }}
        >
          {statusMsg}
        </div>
      )}

      <div className="card" style={{ marginBottom: "20px" }}>
        <form onSubmit={(e) => handleAskGemini(e, false)}>
          <label
            style={{
              display: "block",
              fontSize: "13px",
              fontWeight: 600,
              color: "#eab308",
              marginBottom: "6px",
            }}
          >
            Select Syllabus Unit / Module
          </label>
          <select
            value={selectedModuleId}
            onChange={(e) => setSelectedModuleId(e.target.value)}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.15)",
              background: "#09090b",
              color: "#ffffff",
              marginBottom: "14px",
            }}
          >
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
            {modules.length === 0 && <option value="">Quantum Technologies (All Units)</option>}
          </select>

          <label
            style={{
              display: "block",
              fontSize: "13px",
              fontWeight: 600,
              color: "#eab308",
              marginBottom: "6px",
            }}
          >
            Ask Your Doubt to Gemini AI
          </label>
          <textarea
            rows={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Type 'hi' or ask any doubt from Unit 1, 2, or 3 (e.g., Explain quantum superposition and qubits)..."
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.15)",
              background: "#09090b",
              color: "#ffffff",
              marginBottom: "14px",
              resize: "vertical",
            }}
          />

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="submit" className="btn" disabled={asking || !question.trim()}>
              {asking ? "Asking Gemini AI..." : "Ask Gemini AI ✨"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={asking || !question.trim()}
              onClick={() => handleAskGemini(null, true)}
            >
              Ask Gemini & Escalate to HOD
            </button>
          </div>
        </form>
      </div>

      {latestResponse && (
        <div
          className="card"
          style={{
            borderColor: "rgba(234, 179, 8, 0.45)",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "10px",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308" }}>
              GEMINI AI RESPONSE ({latestResponse.model_used || "gemini-2.5-flash"})
            </span>
            {latestResponse.is_escalated ? (
              <span className="badge badge-green">Escalated to HOD ✓</span>
            ) : (
              latestResponse.id && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: "12px", padding: "6px 12px" }}
                  disabled={escalatingId === latestResponse.id}
                  onClick={() => handleEscalateExisting(latestResponse.id)}
                >
                  {escalatingId === latestResponse.id
                    ? "Sending to HOD..."
                    : "Need Faculty Help? Escalate to HOD →"}
                </button>
              )
            )}
          </div>

          <p style={{ color: "#a1a1aa", fontSize: "14px", marginBottom: "10px" }}>
            <strong>Q:</strong> {latestResponse.question}
          </p>
          <div
            style={{
              whiteSpace: "pre-wrap",
              lineHeight: 1.6,
              color: "#f4f4f5",
              background: "#09090b",
              padding: "14px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {latestResponse.ai_answer}
          </div>
        </div>
      )}

      <h3 style={{ color: "#ffffff", marginBottom: "12px" }}>
        Your Previous Doubts & HOD Replies ({doubts.length})
      </h3>

      {doubts.length === 0 ? (
        <div className="card" style={{ color: "#a1a1aa" }}>
          No doubts asked yet. Ask your first question to Gemini AI above.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {doubts.map((d) => (
            <div key={d.id} className="card" style={{ marginBottom: 0 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "8px",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <strong style={{ color: "#ffffff" }}>{d.question}</strong>
                {d.hod_reply ? (
                  <span className="badge badge-green">HOD Replied ✓</span>
                ) : d.is_escalated ? (
                  <span className="badge" style={{ background: "rgba(234,179,8,0.18)", color: "#eab308" }}>
                    Awaiting HOD Reply
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: "12px", padding: "5px 10px" }}
                    disabled={escalatingId === d.id}
                    onClick={() => handleEscalateExisting(d.id)}
                  >
                    {escalatingId === d.id ? "Escalating..." : "Escalate to HOD"}
                  </button>
                )}
              </div>

              {d.ai_answer && (
                <div
                  style={{
                    fontSize: "14px",
                    color: "#d4d4d8",
                    whiteSpace: "pre-wrap",
                    marginBottom: d.hod_reply ? "10px" : 0,
                  }}
                >
                  <strong style={{ color: "#eab308" }}>Gemini AI:</strong> {d.ai_answer}
                </div>
              )}

              {d.hod_reply && (
                <div
                  style={{
                    marginTop: "8px",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    background: "rgba(34, 197, 94, 0.1)",
                    border: "1px solid rgba(34, 197, 94, 0.35)",
                    color: "#86efac",
                    fontSize: "14px",
                  }}
                >
                  <strong>HOD Reply (Dr. Kante Murali):</strong> {d.hod_reply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}