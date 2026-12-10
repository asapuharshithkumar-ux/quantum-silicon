import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

export default function HodDashboard() {
  const [tab, setTab] = useState("doubts");
  const [modules, setModules] = useState([]);
  const [doubts, setDoubts] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [scores, setScores] = useState([]);
  const [replyText, setReplyText] = useState({});
  const [newQ, setNewQ] = useState({
    module_id: "",
    question_text: "",
    opt0: "",
    opt1: "",
    opt2: "",
    opt3: "",
    correct_option_index: 0,
  });
  const [error, setError] = useState("");

  async function loadDashboard() {
    try {
      const [mods, dList, qList, sList] = await Promise.all([
        apiRequest("/modules/"),
        apiRequest("/hod/doubts"),
        apiRequest("/hod/questions"),
        apiRequest("/hod/scores"),
      ]);
      setModules(mods);
      if (mods.length > 0 && !newQ.module_id) {
        setNewQ((prev) => ({ ...prev, module_id: mods[0].id }));
      }
      setDoubts(dList);
      setQuestions(qList);
      setScores(sList);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleReply(doubtId) {
    const text = replyText[doubtId];
    if (!text || !text.trim()) return;
    try {
      await apiRequest(`/hod/doubts/${doubtId}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply: text.trim() }),
      });
      setReplyText((prev) => ({ ...prev, [doubtId]: "" }));
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleApproval(q) {
    try {
      await apiRequest(`/hod/questions/${q.id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ is_approved: !q.is_approved }),
      });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateQuestion(e) {
    e.preventDefault();
    try {
      await apiRequest("/hod/questions", {
        method: "POST",
        body: JSON.stringify({
          module_id: newQ.module_id,
          question_text: newQ.question_text,
          options: [newQ.opt0, newQ.opt1, newQ.opt2, newQ.opt3],
          correct_option_index: Number(newQ.correct_option_index),
          is_approved: true,
        }),
      });
      setNewQ((prev) => ({ ...prev, question_text: "", opt0: "", opt1: "", opt2: "", opt3: "" }));
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <h2>HOD Dashboard</h2>
      {error && <p className="error-text">{error}</p>}

      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button className={`btn ${tab === "doubts" ? "" : "btn-secondary"}`} onClick={() => setTab("doubts")}>
          Student Doubts ({doubts.filter((d) => d.status === "escalated").length} Escalated)
        </button>
        <button className={`btn ${tab === "questions" ? "" : "btn-secondary"}`} onClick={() => setTab("questions")}>
          Quiz Questions ({questions.length})
        </button>
        <button className={`btn ${tab === "scores" ? "" : "btn-secondary"}`} onClick={() => setTab("scores")}>
          Student Scores ({scores.length})
        </button>
      </div>

      {tab === "doubts" &&
        doubts.map((d) => (
          <div key={d.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong>
                {d.profiles?.full_name} ({d.profiles?.roll_number || "Student"}) — {d.modules?.title}
              </strong>
              <span
                className={`badge ${
                  d.status === "hod_replied"
                    ? "badge-green"
                    : d.status === "escalated"
                    ? "badge-amber"
                    : ""
                }`}
              >
                {d.status}
              </span>
            </div>

            <p><strong>Student Question:</strong> {d.question}</p>
            <p style={{ color: "#475569" }}><strong>AI Answer:</strong> {d.ai_answer}</p>

           {d.hod_reply && (
  <div style={{ background: "rgba(22, 163, 74, 0.16)", border: "1px solid rgba(74, 222, 128, 0.35)", color: "#dcfce7", padding: "12px", borderRadius: "8px", marginBottom: "12px" }}>
    <strong style={{ color: "#86efac" }}>Your Reply:</strong> {d.hod_reply}
  </div>
)}

            <textarea
              className="textarea"
              rows={2}
              placeholder="Write HOD reply to student..."
              value={replyText[d.id] || ""}
              onChange={(e) => setReplyText((prev) => ({ ...prev, [d.id]: e.target.value }))}
            />
            <button className="btn" onClick={() => handleReply(d.id)}>
              Send Reply
            </button>
          </div>
        ))}

      {tab === "questions" && (
        <>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Add Approved Quiz Question</h3>
            <form onSubmit={handleCreateQuestion}>
              <label>Module</label>
              <select
                className="select"
                value={newQ.module_id}
                onChange={(e) => setNewQ({ ...newQ, module_id: e.target.value })}
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>

              <input
                className="input"
                placeholder="Question text"
                value={newQ.question_text}
                onChange={(e) => setNewQ({ ...newQ, question_text: e.target.value })}
                required
              />
              <input className="input" placeholder="Option 1" value={newQ.opt0} onChange={(e) => setNewQ({ ...newQ, opt0: e.target.value })} required />
              <input className="input" placeholder="Option 2" value={newQ.opt1} onChange={(e) => setNewQ({ ...newQ, opt1: e.target.value })} required />
              <input className="input" placeholder="Option 3" value={newQ.opt2} onChange={(e) => setNewQ({ ...newQ, opt2: e.target.value })} required />
              <input className="input" placeholder="Option 4" value={newQ.opt3} onChange={(e) => setNewQ({ ...newQ, opt3: e.target.value })} required />

              <label>Correct Option</label>
              <select
                className="select"
                value={newQ.correct_option_index}
                onChange={(e) => setNewQ({ ...newQ, correct_option_index: Number(e.target.value) })}
              >
                <option value={0}>Option 1</option>
                <option value={1}>Option 2</option>
                <option value={2}>Option 3</option>
                <option value={3}>Option 4</option>
              </select>

              <button className="btn btn-success" type="submit">
                Save Question
              </button>
            </form>
          </div>

          {questions.map((q) => (
            <div key={q.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{q.question_text}</strong>
                <button
                  className={`btn ${q.is_approved ? "btn-success" : "btn-secondary"}`}
                  onClick={() => handleToggleApproval(q)}
                >
                  {q.is_approved ? "Approved ✓" : "Approve Question"}
                </button>
              </div>
              <ul>
                {q.options.map((o, i) => (
                  <li key={i} style={{ fontWeight: i === q.correct_option_index ? 700 : 400 }}>
                    {o} {i === q.correct_option_index ? "(Correct)" : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}

      {tab === "scores" && (
        <div className="card">
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #cbd5e1" }}>
                <th style={{ padding: "8px" }}>Roll Number</th>
                <th style={{ padding: "8px" }}>Student</th>
                <th style={{ padding: "8px" }}>Module</th>
                <th style={{ padding: "8px" }}>Score</th>
                <th style={{ padding: "8px" }}>Date</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((s) => (
                <tr key={s.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "8px" }}>{s.profiles?.roll_number || "-"}</td>
                  <td style={{ padding: "8px" }}>{s.profiles?.full_name}</td>
                  <td style={{ padding: "8px" }}>{s.modules?.title}</td>
                  <td style={{ padding: "8px" }}>
                    <strong>{s.score} / {s.total_questions}</strong>
                  </td>
                  <td style={{ padding: "8px" }}>{new Date(s.submitted_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}