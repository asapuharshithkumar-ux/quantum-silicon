import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

function cleanText(raw) {
  let text = String(raw || "").trim();
  if (!text) return "";
  text = text.replace(/\$\$/g, "").replace(/\$/g, "");
  for (let i = 0; i < 3; i += 1) {
    text = text.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  }
  return text
    .replace(/\\hat\{([^{}]+)\}/g, "$1")
    .replace(/\\text\{([^{}]+)\}/g, "$1")
    .replace(/\\hbar/g, "ħ")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\Psi/g, "Ψ")
    .replace(/\\psi/g, "ψ")
    .replace(/\\nu/g, "ν")
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\theta/g, "θ")
    .replace(/\\varphi|\\phi/g, "φ")
    .replace(/\\pi/g, "π")
    .replace(/\\langle/g, "⟨")
    .replace(/\\rangle/g, "⟩")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/\\geq|\\ge/g, "≥")
    .replace(/\\leq|\\le/g, "≤")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*/g, "");
}

function sortNewestDoubts(list) {
  return [...list].sort((a, b) => {
    const aPriority = a.is_escalated && !a.hod_reply ? 1 : 0;
    const bPriority = b.is_escalated && !b.hod_reply ? 1 : 0;
    if (bPriority !== aPriority) return bPriority - aPriority;
    return String(b.created_at || "").localeCompare(String(a.created_at || ""));
  });
}

export default function HodDashboard() {
  const [activeTab, setActiveTab] = useState("doubts");
  const [doubtFilter, setDoubtFilter] = useState("escalated");
  const [doubts, setDoubts] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [scores, setScores] = useState([]);
  const [modules, setModules] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  const [newModId, setNewModId] = useState("");
  const [newQText, setNewQText] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [correctIdx, setCorrectIdx] = useState(0);
  const [savingQ, setSavingQ] = useState(false);

  async function loadAllData() {
    setLoading(true);
    setError("");
    try {
      const [dashData, modsData] = await Promise.all([
        apiRequest("/hod/dashboard"),
        apiRequest("/modules/").catch(() => []),
      ]);
      const rawDoubts = Array.isArray(dashData?.doubts) ? dashData.doubts : [];
      setDoubts(sortNewestDoubts(rawDoubts));
      setQuestions(Array.isArray(dashData?.questions) ? dashData.questions : []);
      setScores(Array.isArray(dashData?.scores) ? dashData.scores : []);

      const mList = Array.isArray(modsData) ? modsData : [];
      setModules(mList);
      if (mList.length > 0 && !newModId) {
        setNewModId(String(mList[0].id));
      }
    } catch (err) {
      setError(err.message || "Failed to load HOD dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllData();
  }, []);

  async function handleSendReply(doubtId) {
    const text = String(replyDrafts[doubtId] || "").trim();
    if (!text) return;

    setSendingReplyId(doubtId);
    setError("");
    setStatusMsg("");
    try {
      await apiRequest(`/hod/doubts/${doubtId}/reply`, {
        method: "POST",
        body: JSON.stringify({ hod_reply: text }),
      });
      setDoubts((prev) =>
        sortNewestDoubts(
          prev.map((d) =>
            String(d.id) === String(doubtId)
              ? { ...d, hod_reply: text, is_escalated: true }
              : d
          )
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [doubtId]: "" }));
      setStatusMsg("Official HOD reply sent to student ✓");
    } catch (err) {
      setError(err.message || "Failed to send reply.");
    } finally {
      setSendingReplyId(null);
    }
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    if (!newModId || !newQText.trim() || !optA.trim() || !optB.trim()) return;

    setSavingQ(true);
    setError("");
    setStatusMsg("");
    try {
      await apiRequest("/hod/questions", {
        method: "POST",
        body: JSON.stringify({
          module_id: newModId,
          question_text: newQText.trim(),
          options: [optA.trim(), optB.trim(), optC.trim(), optD.trim()].filter(Boolean),
          correct_option_index: Number(correctIdx),
        }),
      });
      setNewQText("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setCorrectIdx(0);
      setStatusMsg("New quiz question added ✓");
      await loadAllData();
    } catch (err) {
      setError(err.message || "Failed to add quiz question.");
    } finally {
      setSavingQ(false);
    }
  }

  async function handleDeleteQuestion(qId) {
    try {
      await apiRequest(`/hod/questions/${qId}`, { method: "DELETE" });
      setQuestions((prev) => prev.filter((q) => String(q.id) !== String(qId)));
      setStatusMsg("Quiz question removed.");
    } catch (err) {
      setError(err.message || "Failed to delete question.");
    }
  }

  const escalatedCount = doubts.filter((d) => d.is_escalated).length;
  const visibleDoubts =
    doubtFilter === "escalated" ? doubts.filter((d) => d.is_escalated) : doubts;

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
            FACULTY & HOD CONTROL PANEL • DEPT. OF ECE
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>HOD Dashboard</h2>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={loadAllData}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Data"}
        </button>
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

      {/* Navigation Tabs */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
        <button
          type="button"
          className="btn"
          style={{
            background: activeTab === "doubts" ? "#4f46e5" : "#27272a",
            color: "#ffffff",
          }}
          onClick={() => setActiveTab("doubts")}
        >
          Student Doubts ({escalatedCount} Escalated / {doubts.length} Total)
        </button>

        <button
          type="button"
          className="btn"
          style={{
            background: activeTab === "questions" ? "#4f46e5" : "#27272a",
            color: "#ffffff",
          }}
          onClick={() => setActiveTab("questions")}
        >
          Quiz Questions ({questions.length})
        </button>

        <button
          type="button"
          className="btn"
          style={{
            background: activeTab === "scores" ? "#4f46e5" : "#27272a",
            color: "#ffffff",
          }}
          onClick={() => setActiveTab("scores")}
        >
          Student Scores ({scores.length})
        </button>
      </div>

      {/* TAB 1: STUDENT DOUBTS */}
      {activeTab === "doubts" && (
        <div>
          <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                borderColor: doubtFilter === "escalated" ? "#eab308" : "rgba(255,255,255,0.12)",
                color: doubtFilter === "escalated" ? "#eab308" : "#d4d4d8",
                fontSize: "13px",
              }}
              onClick={() => setDoubtFilter("escalated")}
            >
              Escalated Doubts ({escalatedCount}) — Newest First
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                borderColor: doubtFilter === "all" ? "#eab308" : "rgba(255,255,255,0.12)",
                color: doubtFilter === "all" ? "#eab308" : "#d4d4d8",
                fontSize: "13px",
              }}
              onClick={() => setDoubtFilter("all")}
            >
              All Student Doubts ({doubts.length})
            </button>
          </div>

          {visibleDoubts.length === 0 ? (
            <div className="card" style={{ color: "#a1a1aa" }}>
              No doubts found in this view. Click "Refresh Data" to check for new submissions.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {visibleDoubts.map((d) => (
                <div key={d.id} className="card" style={{ marginBottom: 0 }}>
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
                    <div style={{ fontSize: "13px" }}>
                      <strong style={{ color: "#ffffff", textTransform: "uppercase" }}>
                        {d.student_name}
                      </strong>{" "}
                      <span style={{ color: "#a1a1aa" }}>• {d.roll_number}</span>{" "}
                      <span style={{ color: "#eab308" }}>• {d.module_title}</span>
                    </div>

                    {d.hod_reply ? (
                      <span className="badge badge-green">HOD Replied ✓</span>
                    ) : d.is_escalated ? (
                      <span
                        className="badge"
                        style={{
                          background: "rgba(234, 179, 8, 0.16)",
                          color: "#eab308",
                          border: "1px solid rgba(234, 179, 8, 0.35)",
                        }}
                      >
                        Escalated to HOD
                      </span>
                    ) : (
                      <span className="badge">AI Answered Only</span>
                    )}
                  </div>

                  <p style={{ color: "#ffffff", fontWeight: 600, margin: "0 0 10px 0" }}>
                    Q: {d.question}
                  </p>

                  {d.ai_answer && (
                    <div
                      style={{
                        background: "#09090b",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderRadius: "8px",
                        padding: "12px 14px",
                        marginBottom: "12px",
                        fontSize: "14px",
                        color: "#d4d4d8",
                        whiteSpace: "pre-wrap",
                        lineHeight: 1.55,
                      }}
                    >
                      <strong style={{ color: "#eab308" }}>AI Response: </strong>
                      {cleanText(d.ai_answer)}
                    </div>
                  )}

                  {d.hod_reply ? (
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: "8px",
                        background: "rgba(34, 197, 94, 0.1)",
                        border: "1px solid rgba(34, 197, 94, 0.35)",
                        color: "#86efac",
                        fontSize: "14px",
                      }}
                    >
                      <strong>Official HOD Reply:</strong> {d.hod_reply}
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <input
                        type="text"
                        value={replyDrafts[d.id] || ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                        placeholder="Write official HOD reply to student..."
                        style={{
                          flex: 1,
                          minWidth: "240px",
                          padding: "10px 12px",
                          borderRadius: "8px",
                          border: "1px solid rgba(255,255,255,0.18)",
                          background: "#ffffff",
                          color: "#09090b",
                        }}
                      />
                      <button
                        type="button"
                        className="btn"
                        disabled={
                          sendingReplyId === d.id || !String(replyDrafts[d.id] || "").trim()
                        }
                        onClick={() => handleSendReply(d.id)}
                      >
                        {sendingReplyId === d.id ? "Sending..." : "Send Reply"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUIZ QUESTIONS */}
      {activeTab === "questions" && (
        <div>
          <div className="card" style={{ marginBottom: "20px" }}>
            <h3 style={{ marginTop: 0, color: "#ffffff" }}>Add Quiz Question</h3>
            <form onSubmit={handleAddQuestion}>
              <select
                value={newModId}
                onChange={(e) => setNewModId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "#09090b",
                  color: "#ffffff",
                  marginBottom: "10px",
                }}
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={newQText}
                onChange={(e) => setNewQText(e.target.value)}
                placeholder="Question text..."
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "#09090b",
                  color: "#ffffff",
                  marginBottom: "10px",
                }}
              />

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "10px",
                  marginBottom: "10px",
                }}
              >
                {[
                  ["Option A", optA, setOptA],
                  ["Option B", optB, setOptB],
                  ["Option C", optC, setOptC],
                  ["Option D", optD, setOptD],
                ].map(([label, val, setter]) => (
                  <input
                    key={label}
                    type="text"
                    value={val}
                    onChange={(e) => setter(e.target.value)}
                    placeholder={label}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.15)",
                      background: "#09090b",
                      color: "#ffffff",
                    }}
                  />
                ))}
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <select
                  value={correctIdx}
                  onChange={(e) => setCorrectIdx(Number(e.target.value))}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid rgba(255,255,255,0.15)",
                    background: "#09090b",
                    color: "#ffffff",
                  }}
                >
                  <option value={0}>Correct: Option A</option>
                  <option value={1}>Correct: Option B</option>
                  <option value={2}>Correct: Option C</option>
                  <option value={3}>Correct: Option D</option>
                </select>

                <button type="submit" className="btn" disabled={savingQ}>
                  {savingQ ? "Saving..." : "Save Question"}
                </button>
              </div>
            </form>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {questions.map((q, idx) => (
              <div key={q.id || idx} className="card" style={{ marginBottom: 0 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "12px", color: "#eab308", marginBottom: "4px" }}>
                      {q.module_title}
                    </div>
                    <strong style={{ color: "#ffffff" }}>
                      {idx + 1}. {q.question_text}
                    </strong>
                    <div style={{ fontSize: "13px", color: "#a1a1aa", marginTop: "6px" }}>
                      Correct Option: <strong style={{ color: "#86efac" }}>{q.correct_option}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: "12px", padding: "6px 10px" }}
                    onClick={() => handleDeleteQuestion(q.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT SCORES */}
      {activeTab === "scores" && (
        <div className="card" style={{ overflowX: "auto" }}>
          {scores.length === 0 ? (
            <p style={{ color: "#a1a1aa", margin: 0 }}>No quiz attempts recorded yet.</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.12)", textAlign: "left" }}>
                  <th style={{ padding: "10px", color: "#eab308" }}>Student</th>
                  <th style={{ padding: "10px", color: "#eab308" }}>Roll No.</th>
                  <th style={{ padding: "10px", color: "#eab308" }}>Module</th>
                  <th style={{ padding: "10px", color: "#eab308" }}>Score</th>
                  <th style={{ padding: "10px", color: "#eab308" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {scores.map((s, idx) => (
                  <tr
                    key={s.id || idx}
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
                  >
                    <td style={{ padding: "10px", color: "#ffffff" }}>{s.student_name}</td>
                    <td style={{ padding: "10px", color: "#a1a1aa" }}>{s.roll_number}</td>
                    <td style={{ padding: "10px", color: "#d4d4d8" }}>{s.module_title}</td>
                    <td style={{ padding: "10px", color: "#ffffff" }}>
                      {s.score}/{s.total_questions} ({s.percentage}%)
                    </td>
                    <td style={{ padding: "10px" }}>
                      <span className={s.passed ? "badge badge-green" : "badge"}>
                        {s.passed ? "Passed ✓" : "Below 80%"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}