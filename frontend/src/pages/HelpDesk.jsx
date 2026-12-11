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

function sanitizeReadableText(raw) {
  let text = String(raw || "").trim();
  if (!text) return "";

  text = text.replace(/\$\$/g, "").replace(/\$/g, "");
  for (let i = 0; i < 3; i += 1) {
    text = text.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  }
  text = text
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
    .replace(/\\varphi/g, "φ")
    .replace(/\\phi/g, "φ")
    .replace(/\\pi/g, "π")
    .replace(/\\langle/g, "⟨")
    .replace(/\\rangle/g, "⟩")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/\\geq|\\ge/g, "≥")
    .replace(/\\leq|\\le/g, "≤")
    .replace(/\\approx/g, "≈")
    .replace(/\\partial/g, "∂")
    .replace(/\\quad/g, " ")
    .replace(/^#{1,6}\s*/gm, "");

  return text;
}

function renderBoldInline(line) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} style={{ color: "#ffffff" }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part.replace(/\*\*/g, "")}</span>;
  });
}

function FormattedAnswer({ text }) {
  const cleaned = sanitizeReadableText(text);
  const lines = cleaned
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const blocks = [];
  let currentBullets = [];

  const flushBullets = () => {
    if (currentBullets.length > 0) {
      blocks.push({ type: "bullets", items: currentBullets });
      currentBullets = [];
    }
  };

  lines.forEach((line) => {
    if (/^(•|\*|-)\s+/.test(line)) {
      currentBullets.push(line.replace(/^(•|\*|-)\s+/, ""));
    } else {
      flushBullets();
      const plainHeader = line.replace(/\*\*/g, "");
      if (/^(Main Answer|Key Points)\s*:?$/i.test(plainHeader)) {
        blocks.push({ type: "heading", text: plainHeader.replace(/:$/, "") });
      } else {
        blocks.push({ type: "paragraph", text: line });
      }
    }
  });
  flushBullets();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", lineHeight: 1.65 }}>
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <div
              key={idx}
              style={{
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.6px",
                textTransform: "uppercase",
                color: "#eab308",
                marginTop: idx === 0 ? 0 : "4px",
              }}
            >
              {block.text}
            </div>
          );
        }

        if (block.type === "bullets") {
          return (
            <ul
              key={idx}
              style={{
                margin: "2px 0",
                paddingLeft: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                color: "#e4e4e7",
              }}
            >
              {block.items.map((item, bIdx) => (
                <li key={bIdx} style={{ paddingLeft: "4px" }}>
                  {renderBoldInline(item)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={idx} style={{ margin: 0, color: "#f4f4f5" }}>
            {renderBoldInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}

export default function HelpDesk() {
  const [modules, setModules] = useState([]);
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [question, setQuestion] = useState("");
  const [doubts, setDoubts] = useState([]);
  const [latestResponse, setLatestResponse] = useState(null);
  const [asking, setAsking] = useState(false);
  const [escalatingKey, setEscalatingKey] = useState(null);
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
            ? `Asked to HOD & ${res.email_status || "mail sent to HOD"} ✓`
            : `Asked to HOD (${res.email_status || "saved to HOD dashboard"})`
        );
      }
      loadDoubts();
    } catch (err) {
      setError(err.message || "Failed to get answer from Gemini AI.");
    } finally {
      setAsking(false);
    }
  }

  async function handleAskHod(doubtItem, keyPrefix = "latest") {
    if (!doubtItem) return;
    const itemKey = `${keyPrefix}-${doubtItem.id || doubtItem.question}`;
    setEscalatingKey(itemKey);
    setError("");
    setStatusMsg("");

    const reqOptions = {
      method: "POST",
      body: JSON.stringify({
        doubt_id: doubtItem.id || null,
        question: doubtItem.question || "",
        ai_answer: doubtItem.ai_answer || "",
        module_id: doubtItem.module_id || selectedModuleId || null,
        module_title: doubtItem.module_title || "Quantum Technologies",
      }),
    };

    try {
      const res = await requestWithFallback("/help-desk/escalate", "/doubts/escalate", reqOptions);
      setStatusMsg(
        res.email_sent
          ? `Sent to HOD & ${res.email_status || "mail delivered"} ✓`
          : `Sent to HOD dashboard (${res.email_status || "check Render mail env"})`
      );

      if (
        latestResponse &&
        ((doubtItem.id && String(latestResponse.id) === String(doubtItem.id)) ||
          latestResponse.question === doubtItem.question)
      ) {
        setLatestResponse((prev) => ({
          ...prev,
          id: res.id || prev.id,
          is_escalated: true,
          email_sent: res.email_sent,
          email_status: res.email_status,
        }));
      }
      loadDoubts();
    } catch (err) {
      setError(err.message || "Could not send doubt to HOD.");
    } finally {
      setEscalatingKey(null);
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
            placeholder="Type 'hi' or ask any doubt from Unit 1, 2, or 3..."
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
              Ask Gemini & Mail HOD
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
          <div style={{ marginBottom: "10px" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308" }}>
              GEMINI AI RESPONSE ({latestResponse.model_used || "gemini-3.8-flash"})
            </span>
          </div>

          <p style={{ color: "#a1a1aa", fontSize: "14px", marginBottom: "12px" }}>
            <strong>Q:</strong> {latestResponse.question}
          </p>

          <div
            style={{
              background: "#09090b",
              padding: "16px",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <FormattedAnswer text={latestResponse.ai_answer} />
          </div>

          <div
            style={{
              marginTop: "14px",
              paddingTop: "12px",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <span style={{ fontSize: "13px", color: "#a1a1aa" }}>
              {latestResponse.is_escalated
                ? latestResponse.email_status || "Sent to HOD & mail notification triggered ✓"
                : "Still have a doubt? Forward this question & AI answer to Dr. Kante Murali:"}
            </span>

            {latestResponse.is_escalated ? (
              <span className="badge badge-green">Asked to HOD • Mail Sent ✓</span>
            ) : (
              <button
                type="button"
                className="btn"
                disabled={
                  escalatingKey === `latest-${latestResponse.id || latestResponse.question}`
                }
                onClick={() => handleAskHod(latestResponse, "latest")}
              >
                {escalatingKey === `latest-${latestResponse.id || latestResponse.question}`
                  ? "Sending Mail to HOD..."
                  : "Ask to HOD 📩"}
              </button>
            )}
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
          {doubts.map((d) => {
            const rowKey = `list-${d.id || d.question}`;
            return (
              <div key={d.id || d.question} className="card" style={{ marginBottom: 0 }}>
                <div style={{ marginBottom: "10px" }}>
                  <strong style={{ color: "#ffffff" }}>Q: {d.question}</strong>
                </div>

                {d.ai_answer && (
                  <div
                    style={{
                      fontSize: "14px",
                      background: "#09090b",
                      padding: "12px 14px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.06)",
                      marginBottom: "10px",
                    }}
                  >
                    <FormattedAnswer text={d.ai_answer} />
                  </div>
                )}

                {d.hod_reply && (
                  <div
                    style={{
                      marginBottom: "10px",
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

                <div
                  style={{
                    paddingTop: "10px",
                    borderTop: "1px solid rgba(255,255,255,0.08)",
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  {d.hod_reply ? (
                    <span className="badge badge-green">HOD Replied ✓</span>
                  ) : d.is_escalated ? (
                    <span
                      className="badge"
                      style={{ background: "rgba(234,179,8,0.18)", color: "#eab308" }}
                    >
                      Asked to HOD • Mail Sent ✓
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: "12px", padding: "6px 12px" }}
                      disabled={escalatingKey === rowKey}
                      onClick={() => handleAskHod(d, "list")}
                    >
                      {escalatingKey === rowKey ? "Mailing HOD..." : "Ask to HOD 📩"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}