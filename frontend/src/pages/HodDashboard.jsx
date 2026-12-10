import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

const LETTERS = ["A", "B", "C", "D"];

export default function HodDashboard() {
  const [activeTab, setActiveTab] = useState("doubts");
  const [doubts, setDoubts] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [scores, setScores] = useState([]);
  const [modules, setModules] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [togglingQId, setTogglingQId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // New question form state
  const [newModId, setNewModId] = useState("");
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newOpts, setNewOpts] = useState(["", "", "", ""]);
  const [newCorrectIdx, setNewCorrectIdx] = useState(0);
  const [creatingQ, setCreatingQ] = useState(false);

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/hod/dashboard");
      setDoubts(data.doubts || []);
      setQuestions(data.questions || []);
      setScores(data.scores || []);
      const mods = data.modules || [];
      setModules(mods);
      if (mods.length > 0 && !newModId) {
        setNewModId(String(mods[0].id));
      }
    } catch (err) {
      const msg = err?.message || "Failed to fetch";
      setError(
        msg.toLowerCase().includes("failed to fetch")
          ? "Cannot reach backend at http://localhost:8000 — start Uvicorn in PowerShell and disable Brave Shields for localhost."
          : msg
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleSendReply(doubtId) {
    const text = (replyDrafts[doubtId] || "").trim();
    if (!text) return;

    try {
      setSendingReplyId(doubtId);
      setError("");
      await apiRequest(`/hod/doubts/${doubtId}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply: text }),
      });

      setDoubts((prev) =>
        prev.map((d) =>
          String(d.id) === String(doubtId)
            ? { ...d, hod_reply: text, is_escalated: false }
            : d
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [doubtId]: "" }));
    } catch (err) {
      setError(err.message || "Failed to send HOD reply.");
    } finally {
      setSendingReplyId(null);
    }
  }

  async function handleToggleApproval(qId, currentApproved) {
    try {
      setTogglingQId(qId);
      const res = await apiRequest(`/hod/questions/${qId}/approve`, {
        method: "POST",
        body: JSON.stringify({ is_approved: !currentApproved }),
      });
      setQuestions((prev) =>
        prev.map((q) =>
          String(q.id) === String(qId) ? { ...q, is_approved: res.is_approved } : q
        )
      );
    } catch (err) {
      setError(err.message || "Failed to update question approval.");
    } finally {
      setTogglingQId(null);
    }
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    if (!newQuestionText.trim() || newOpts.some((o) => !o.trim())) return;

    try {
      setCreatingQ(true);
      setError("");
      await apiRequest("/hod/questions", {
        method: "POST",
        body: JSON.stringify({
          module_id: newModId,
          question_text: newQuestionText.trim(),
          options: newOpts.map((o) => o.trim()),
          correct_option_index: Number(newCorrectIdx),
        }),
      });
      setNewQuestionText("");
      setNewOpts(["", "", "", ""]);
      setNewCorrectIdx(0);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Could not add question.");
    } finally {
      setCreatingQ(false);
    }
  }

  const escalatedCount = doubts.filter((d) => d.is_escalated).length;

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
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308", letterSpacing: "0.8px" }}>
            FACULTY &amp; HOD CONTROL PANEL • DEPT. OF ECE
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>HOD Dashboard</h2>
        </div>

        <button type="button" className="btn btn-secondary" onClick={loadDashboard}>
          Refresh Data
        </button>
      </div>

      {error && <div className="error-text">{error}</div>}

      {/* Navigation Tabs */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "22px", flexWrap: "wrap" }}>
        <button
          type="button"
          className={`btn ${activeTab === "doubts" ? "" : "btn-secondary"}`}
          onClick={() => setActiveTab("doubts")}
        >
          Student Doubts ({escalatedCount} Escalated / {doubts.length} Total)
        </button>
        <button
          type="button"
          className={`btn ${activeTab === "questions" ? "" : "btn-secondary"}`}
          onClick={() => setActiveTab("questions")}
        >
          Quiz Questions ({questions.length})
        </button>
        <button
          type="button"
          className={`btn ${activeTab === "scores" ? "" : "btn-secondary"}`}
          onClick={() => setActiveTab("scores")}
        >
          Student Scores ({scores.length})
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ color: "#eab308" }}>
          Loading HOD dashboard records...
        </div>
      ) : (
        <>
          {/* TAB 1: STUDENT DOUBTS & HOD REPLIES */}
          {activeTab === "doubts" && (
            <div>
              {doubts.length === 0 ? (
                <div className="card" style={{ color: "#a1a1aa" }}>
                  No student doubts submitted yet. When students ask questions in the{" "}
                  <strong style={{ color: "#eab308" }}>AI Help Desk</strong> or escalate a doubt,
                  they appear here for your reply.
                </div>
              ) : (
                doubts.map((d) => (
                  <div key={d.id} className="card">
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
                      <div>
                        <strong style={{ color: "#ffffff" }}>{d.student_name}</strong>
                        {d.roll_number && (
                          <span style={{ color: "#a1a1aa", fontSize: "13px" }}>
                            {" "}
                            • {d.roll_number}
                          </span>
                        )}
                        <span style={{ color: "#eab308", fontSize: "13px" }}>
                          {" "}
                          • {d.module_title}
                        </span>
                      </div>

                      <span
                        className={`badge ${
                          d.hod_reply
                            ? "badge-green"
                            : d.is_escalated
                            ? "badge-amber"
                            : "badge-green"
                        }`}
                      >
                        {d.hod_reply
                          ? "HOD Replied ✓"
                          : d.is_escalated
                          ? "Escalated to HOD"
                          : "Answered by AI"}
                      </span>
                    </div>

                    <p style={{ color: "#ffffff", fontWeight: 600, margin: "8px 0" }}>
                      Q: {d.question}
                    </p>

                    {d.ai_answer && (
                      <div
                        style={{
                          padding: "10px 14px",
                          borderRadius: "8px",
                          background: "#09090b",
                          border: "1px solid #27272a",
                          color: "#d4d4d8",
                          fontSize: "14px",
                          marginBottom: "12px",
                        }}
                      >
                        <strong style={{ color: "#eab308" }}>AI Response:</strong> {d.ai_answer}
                      </div>
                    )}

                    {d.hod_reply && (
                      <div
                        style={{
                          padding: "10px 14px",
                          borderRadius: "8px",
                          background: "rgba(22, 163, 74, 0.14)",
                          border: "1px solid rgba(74, 222, 128, 0.35)",
                          color: "#86efac",
                          fontSize: "14px",
                          marginBottom: "12px",
                        }}
                      >
                        <strong>HOD Reply:</strong> {d.hod_reply}
                      </div>
                    )}

                    {/* HOD Reply Input */}
                    <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                      <input
                        type="text"
                        placeholder={
                          d.hod_reply
                            ? "Update your HOD reply..."
                            : "Write official HOD reply to student..."
                        }
                        value={replyDrafts[d.id] || ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [d.id]: e.target.value,
                          }))
                        }
                        style={{ flex: 1, marginBottom: 0 }}
                      />
                      <button
                        type="button"
                        className="btn btn-success"
                        disabled={sendingReplyId === d.id || !(replyDrafts[d.id] || "").trim()}
                        onClick={() => handleSendReply(d.id)}
                      >
                        {sendingReplyId === d.id ? "Sending..." : "Send Reply"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: QUIZ QUESTIONS BANK & APPROVAL */}
          {activeTab === "questions" && (
            <div>
              {/* Add New Quiz Question Form */}
              <form onSubmit={handleAddQuestion} className="card">
                <h3 style={{ marginTop: 0, color: "#eab308", fontSize: "17px" }}>
                  + Add Approved Quiz Question
                </h3>
                <div style={{ display: "grid", gap: "12px" }}>
                  <select
                    value={newModId}
                    onChange={(e) => setNewModId(e.target.value)}
                    required
                  >
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Enter MCQ question text..."
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    required
                  />

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    {LETTERS.map((letter, idx) => (
                      <input
                        key={letter}
                        type="text"
                        placeholder={`Option ${letter}`}
                        value={newOpts[idx]}
                        onChange={(e) => {
                          const next = [...newOpts];
                          next[idx] = e.target.value;
                          setNewOpts(next);
                        }}
                        required
                      />
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                    <label style={{ color: "#d4d4d8", fontSize: "14px" }}>
                      Correct Option:
                    </label>
                    <select
                      value={newCorrectIdx}
                      onChange={(e) => setNewCorrectIdx(Number(e.target.value))}
                      style={{ width: "120px", marginBottom: 0 }}
                    >
                      {LETTERS.map((letter, idx) => (
                        <option key={letter} value={idx}>
                          Option {letter}
                        </option>
                      ))}
                    </select>

                    <button type="submit" className="btn btn-success" disabled={creatingQ}>
                      {creatingQ ? "Saving..." : "Save Question"}
                    </button>
                  </div>
                </div>
              </form>

              {questions.length === 0 ? (
                <div className="card" style={{ color: "#a1a1aa" }}>
                  No quiz questions found in Supabase.
                </div>
              ) : (
                questions.map((q, idx) => (
                  <div key={q.id} className="card">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "10px",
                        gap: "10px",
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308" }}>
                        Q{idx + 1} • {q.module_title}
                      </span>

                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span className={`badge ${q.is_approved ? "badge-green" : "badge-amber"}`}>
                          {q.is_approved ? "Approved ✓" : "Pending Approval"}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: "6px 12px", fontSize: "12px" }}
                          disabled={togglingQId === q.id}
                          onClick={() => handleToggleApproval(q.id, q.is_approved)}
                        >
                          {q.is_approved ? "Unapprove" : "Approve"}
                        </button>
                      </div>
                    </div>

                    <p style={{ color: "#ffffff", fontWeight: 600, marginTop: 0 }}>
                      {q.question_text}
                    </p>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      {(q.options || []).map((optText, optIdx) => {
                        const letter = LETTERS[optIdx];
                        const isCorrect = letter === q.correct_option;
                        return (
                          <div
                            key={letter}
                            style={{
                              padding: "8px 12px",
                              borderRadius: "6px",
                              fontSize: "14px",
                              background: isCorrect ? "rgba(22, 163, 74, 0.16)" : "#09090b",
                              border: isCorrect
                                ? "1px solid rgba(74, 222, 128, 0.4)"
                                : "1px solid #27272a",
                              color: isCorrect ? "#86efac" : "#d4d4d8",
                            }}
                          >
                            <strong>{letter}.</strong> {optText} {isCorrect ? "✓" : ""}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: STUDENT SCORES */}
          {activeTab === "scores" && (
            <div className="card" style={{ overflowX: "auto" }}>
              {scores.length === 0 ? (
                <div style={{ color: "#a1a1aa" }}>No student quiz attempts recorded yet.</div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #3f3f46", color: "#eab308", fontSize: "13px" }}>
                      <th style={{ padding: "10px" }}>Student</th>
                      <th style={{ padding: "10px" }}>Roll No</th>
                      <th style={{ padding: "10px" }}>Module</th>
                      <th style={{ padding: "10px" }}>Score</th>
                      <th style={{ padding: "10px" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scores.map((s) => (
                      <tr key={s.id} style={{ borderBottom: "1px solid #27272a", fontSize: "14px" }}>
                        <td style={{ padding: "10px", color: "#ffffff" }}>{s.student_name}</td>
                        <td style={{ padding: "10px", color: "#a1a1aa" }}>{s.roll_number || "—"}</td>
                        <td style={{ padding: "10px", color: "#d4d4d8" }}>{s.module_title}</td>
                        <td style={{ padding: "10px", color: "#ffffff", fontWeight: 600 }}>
                          {s.score}/{s.total_questions} ({s.percentage}%)
                        </td>
                        <td style={{ padding: "10px" }}>
                          <span className={`badge ${s.passed ? "badge-green" : "badge-amber"}`}>
                            {s.passed ? "Certified ✓" : "Below 80%"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}