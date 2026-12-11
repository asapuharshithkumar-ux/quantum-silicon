import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

function normalizeList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.attempts)) return payload.attempts;
  if (Array.isArray(payload?.progress)) return payload.progress;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}

function getStoredSet(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

function getStoredQuizScores() {
  try {
    const raw = JSON.parse(localStorage.getItem("quiz_scores") || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function extractProgressData(attemptsPayload, progressPayload) {
  const passedIds = getStoredSet("passed_modules");
  const scoreMap = getStoredQuizScores();

  const records = [
    ...normalizeList(attemptsPayload),
    ...normalizeList(progressPayload),
  ];

  if (Array.isArray(progressPayload?.completed_module_ids)) {
    progressPayload.completed_module_ids.forEach((id) => {
      if (id != null) passedIds.add(String(id));
    });
  }

  records.forEach((item) => {
    const score = Number(item?.score ?? 0);
    const total = Number(item?.total_questions ?? 5);
    const pct =
      item?.percentage != null
        ? Number(item.percentage)
        : total > 0
        ? Math.round((score / total) * 100)
        : 0;

    const isPassed =
      item?.passed === true ||
      item?.is_completed === true ||
      item?.completed === true ||
      String(item?.status || "").toLowerCase() === "completed" ||
      pct >= 80;

    const mid = item?.module_id ?? item?.id;
    if (mid != null) {
      const key = String(mid);
      const prevPct = Number(scoreMap[key]?.percentage ?? 0);
      if (pct >= prevPct) {
        scoreMap[key] = {
          score,
          total,
          percentage: pct,
          passed: Boolean(scoreMap[key]?.passed || isPassed),
        };
      }
      if (isPassed) {
        passedIds.add(key);
      }
    }
  });

  return { passedIds, scoreMap };
}

export default function Modules({ profile }) {
  const [modules, setModules] = useState([]);
  const [viewedIds, setViewedIds] = useState(new Set());
  const [passedIds, setPassedIds] = useState(new Set());
  const [quizScores, setQuizScores] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadModulesAndProgress() {
      setLoading(true);
      setError("");
      try {
        const [modsRes, attemptsA, attemptsB, progressA, progressB] =
          await Promise.all([
            apiRequest("/modules/"),
            apiRequest("/quiz/my-attempts").catch(() => []),
            apiRequest("/quiz/attempts").catch(() => []),
            apiRequest("/modules/progress").catch(() => null),
            apiRequest("/progress").catch(() => null),
          ]);
        if (!active) return;

        const modList = normalizeList(modsRes);
        const viewedSet = getStoredSet("viewed_modules");
        const { passedIds: quizPassedSet, scoreMap } = extractProgressData(
          [...normalizeList(attemptsA), ...normalizeList(attemptsB)],
          progressA || progressB
        );

        modList.forEach((m) => {
          const mid = String(m.id);
          if (m?.is_viewed || m?.viewed) {
            viewedSet.add(mid);
          }
          if (m?.is_completed || m?.completed || m?.passed) {
            quizPassedSet.add(mid);
            viewedSet.add(mid);
          }
        });

        setModules(modList);
        setViewedIds(viewedSet);
        setPassedIds(quizPassedSet);
        setQuizScores(scoreMap);
      } catch (err) {
        if (active) setError(err.message || "Failed to load course modules.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadModulesAndProgress();
    return () => {
      active = false;
    };
  }, []);

  const totalCount = modules.length;
  const viewedCount = modules.filter((m) => viewedIds.has(String(m.id))).length;
  const passedCount = modules.filter((m) => passedIds.has(String(m.id))).length;
  const completedCount = modules.filter(
    (m) => viewedIds.has(String(m.id)) && passedIds.has(String(m.id))
  ).length;

  const videosPercent =
    totalCount > 0 ? Math.round((viewedCount / totalCount) * 100) : 0;
  const quizzesPercent =
    totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
  const overallPercent =
    totalCount > 0
      ? Math.round(((viewedCount * 0.5 + passedCount * 0.5) / totalCount) * 100)
      : 0;

  const allCompleted = totalCount > 0 && completedCount === totalCount;

  if (loading) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading course modules...
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      {/* Header */}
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
            DEPARTMENT OF ECE • QUANTUM SILICON CURRICULUM
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            Course Modules ({completedCount}/{totalCount} Completed)
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {allCompleted && (
            <Link to="/certificate" className="btn">
              View Certificate 🎓
            </Link>
          )}
          <Link to="/help-desk" className="btn btn-secondary">
            Ask AI Help Desk
          </Link>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      {/* Overall Course Completion Progress Dashboard Card */}
      <div
        className="card"
        style={{
          marginBottom: "20px",
          borderColor: allCompleted
            ? "rgba(34, 197, 94, 0.5)"
            : "rgba(234, 179, 8, 0.35)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div>
            <span
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                color: "#eab308",
                letterSpacing: "0.8px",
              }}
            >
              OVERALL COURSE COMPLETION PROGRESS
            </span>
            <div
              style={{
                fontSize: "14px",
                color: "#d4d4d8",
                marginTop: "3px",
              }}
            >
              Videos Viewed:{" "}
              <strong style={{ color: "#ffffff" }}>
                {viewedCount}/{totalCount} ({videosPercent}%)
              </strong>{" "}
              • Quizzes Passed:{" "}
              <strong style={{ color: "#ffffff" }}>
                {passedCount}/{totalCount} ({quizzesPercent}%)
              </strong>{" "}
              • Modules Completed:{" "}
              <strong style={{ color: allCompleted ? "#4ade80" : "#ffffff" }}>
                {completedCount}/{totalCount}
              </strong>
            </div>
          </div>

          <div
            style={{
              fontSize: "24px",
              fontWeight: 800,
              color: allCompleted ? "#4ade80" : "#eab308",
            }}
          >
            {overallPercent}%
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div
          style={{
            width: "100%",
            height: "10px",
            background: "rgba(255, 255, 255, 0.08)",
            borderRadius: "999px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${overallPercent}%`,
              height: "100%",
              background: allCompleted
                ? "linear-gradient(90deg, #16a34a, #4ade80)"
                : "linear-gradient(90deg, #ca8a04, #eab308)",
              borderRadius: "999px",
              transition: "width 0.35s ease",
            }}
          />
        </div>
      </div>

      {/* Certificate Unlocked Banner */}
      {allCompleted && (
        <div
          className="card"
          style={{
            marginBottom: "20px",
            borderColor: "rgba(234, 179, 8, 0.55)",
            background: "rgba(234, 179, 8, 0.08)",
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
                color: "#eab308",
                letterSpacing: "0.8px",
              }}
            >
              ALL {totalCount} MODULES COMPLETED (100%) ✓
            </span>
            <h3 style={{ margin: "4px 0", color: "#ffffff" }}>
              Congratulations{profile?.full_name ? `, ${profile.full_name}` : ""}! Your Certificate is Ready
            </h3>
            <p style={{ margin: 0, color: "#d4d4d8", fontSize: "13.5px" }}>
              You have watched all {totalCount} lectures and passed all {totalCount} assessments. Open your official Certificate of Achievement to download it as a PDF.
            </p>
          </div>
          <Link to="/certificate" className="btn">
            Open Certificate 🎓
          </Link>
        </div>
      )}

      {/* Module Cards Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "18px",
        }}
      >
        {modules.map((mod, idx) => {
          const mid = String(mod.id);
          const isViewed = viewedIds.has(mid);
          const isQuizPassed = passedIds.has(mid);
          const isDone = isViewed && isQuizPassed;
          const scoreInfo = quizScores[mid];
          const quizPct = isQuizPassed
            ? Math.max(80, Number(scoreInfo?.percentage ?? 80))
            : scoreInfo?.percentage != null
            ? Number(scoreInfo.percentage)
            : null;

          const videoPct = isViewed ? 100 : 0;
          const modulePct = (isViewed ? 50 : 0) + (isQuizPassed ? 50 : 0);

          return (
            <div
              key={mod.id}
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                borderColor: isDone
                  ? "rgba(34, 197, 94, 0.45)"
                  : "rgba(255, 255, 255, 0.08)",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#eab308",
                      letterSpacing: "0.7px",
                    }}
                  >
                    UNIT {mod.unit_number || mod.order_index || idx + 1}
                  </span>
                  <span className={isDone ? "badge badge-green" : "badge"}>
                    {isDone
                      ? "Completed ✓ (100%)"
                      : isViewed
                      ? "Viewed • Quiz Pending (50%)"
                      : "Not Started (0%)"}
                  </span>
                </div>

                <h3 style={{ margin: "0 0 8px 0", color: "#ffffff" }}>
                  {mod.title}
                </h3>
                <p style={{ color: "#a1a1aa", fontSize: "14px", marginTop: 0 }}>
                  {mod.description}
                </p>

                {/* Per-Module Video & Quiz Percentage Breakdown */}
                <div
                  style={{
                    marginTop: "12px",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid rgba(255, 255, 255, 0.06)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "12px",
                      color: "#d4d4d8",
                      marginBottom: "6px",
                    }}
                  >
                    <span>
                      Video: <strong style={{ color: isViewed ? "#4ade80" : "#a1a1aa" }}>{videoPct}%</strong>
                    </span>
                    <span>
                      Quiz:{" "}
                      <strong
                        style={{
                          color: isQuizPassed
                            ? "#4ade80"
                            : quizPct != null
                            ? "#f87171"
                            : "#a1a1aa",
                        }}
                      >
                        {quizPct != null ? `${quizPct}%` : "Pending"}
                      </strong>
                    </span>
                    <span>
                      Total: <strong style={{ color: "#eab308" }}>{modulePct}%</strong>
                    </span>
                  </div>

                  <div
                    style={{
                      width: "100%",
                      height: "6px",
                      background: "rgba(255, 255, 255, 0.08)",
                      borderRadius: "999px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${modulePct}%`,
                        height: "100%",
                        background: isDone ? "#22c55e" : "#eab308",
                        borderRadius: "999px",
                        transition: "width 0.3s ease",
                      }}
                    />
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: "16px",
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <Link to={`/modules/${mod.id}`} className="btn">
                  {isDone
                    ? "Review Module"
                    : isViewed
                    ? "Rewatch Lecture"
                    : "Start Module"}
                </Link>
                {isViewed && (
                  <Link
                    to={`/modules/${mod.id}/quiz`}
                    className="btn btn-secondary"
                  >
                    {isQuizPassed ? "Retake Quiz" : "Take Quiz"}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}