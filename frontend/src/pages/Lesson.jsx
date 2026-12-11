import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../lib/api";

function getStoredIds(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveStoredId(key, id) {
  try {
    const set = getStoredIds(key);
    set.add(String(id));
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // Ignore storage errors
  }
}

function toEmbedUrl(url) {
  if (!url) return "";
  if (url.includes("/embed/")) return url;
  const shortMatch = url.match(/youtu\.be\/([^?&]+)/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  const watchMatch = url.match(/[?&]v=([^&]+)/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  return url;
}

export default function Lesson() {
  const { moduleId } = useParams();
  const [moduleData, setModuleData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isViewed, setIsViewed] = useState(false);
  const [isQuizPassed, setIsQuizPassed] = useState(false);
  const [markingViewed, setMarkingViewed] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadLesson() {
      setLoading(true);
      setError("");
      try {
        const mod = await apiRequest(`/modules/${moduleId}`);
        if (!active) return;
        setModuleData(mod);

        const viewedSet = getStoredIds("viewed_modules");
        const passedSet = getStoredIds("passed_modules");

        const viewed =
          Boolean(mod?.is_viewed || mod?.viewed) || viewedSet.has(String(moduleId));
        const passed =
          Boolean(mod?.is_completed || mod?.completed || mod?.passed) ||
          passedSet.has(String(moduleId));

        setIsViewed(viewed);
        setIsQuizPassed(passed);
      } catch (err) {
        if (active) setError(err.message || "Failed to load module lesson.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadLesson();
    return () => {
      active = false;
    };
  }, [moduleId]);

  async function handleMarkAsViewed() {
    if (isViewed || markingViewed) return;
    setMarkingViewed(true);
    saveStoredId("viewed_modules", moduleId);
    setIsViewed(true);

    // Sync with backend if endpoint exists, without blocking UI
    try {
      await apiRequest(`/modules/${moduleId}/view`, { method: "POST" });
    } catch {
      try {
        await apiRequest(`/modules/${moduleId}/mark-viewed`, { method: "POST" });
      } catch {
        // Local persistence already updated
      }
    } finally {
      setMarkingViewed(false);
    }
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading module lecture...
        </div>
      </div>
    );
  }

  if (error || !moduleData) {
    return (
      <div className="container">
        <div className="error-text">{error || "Module not found."}</div>
        <Link to="/modules" className="btn btn-secondary">
          Back to Modules
        </Link>
      </div>
    );
  }

  const embedUrl = toEmbedUrl(moduleData.video_url || moduleData.youtube_url);
  const pdfUrl = moduleData.pdf_url || moduleData.notes_url;
  const isCompleted = isViewed && isQuizPassed;

  return (
    <div className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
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
            UNIT {moduleData.unit_number || moduleData.order_index || moduleId} • LECTURE &amp; NOTES
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>{moduleData.title}</h2>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <span className={isCompleted ? "badge badge-green" : "badge"}>
            {isCompleted
              ? "Module Completed ✓"
              : isViewed
              ? "Video Viewed • Quiz Pending"
              : "Step 1: Watch Lecture"}
          </span>
          <Link to="/modules" className="btn btn-secondary">
            All Modules
          </Link>
        </div>
      </div>

      {/* Video Player Card */}
      <div className="card" style={{ marginBottom: "20px" }}>
        {embedUrl ? (
          <div
            style={{
              position: "relative",
              paddingBottom: "56.25%",
              height: 0,
              overflow: "hidden",
              borderRadius: "8px",
              background: "#000000",
            }}
          >
            <iframe
              src={embedUrl}
              title={moduleData.title}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                border: 0,
              }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <p style={{ color: "#a1a1aa" }}>No lecture video attached to this module.</p>
        )}

        {/* Mark as Viewed + Quiz Action Bar */}
        <div
          style={{
            marginTop: "16px",
            paddingTop: "14px",
            borderTop: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={isViewed ? "btn btn-secondary" : "btn"}
              onClick={handleMarkAsViewed}
              disabled={isViewed || markingViewed}
              style={
                isViewed
                  ? {
                      borderColor: "rgba(34, 197, 94, 0.5)",
                      color: "#4ade80",
                      cursor: "default",
                    }
                  : undefined
              }
            >
              {isViewed
                ? "✓ Viewed"
                : markingViewed
                ? "Marking..."
                : "Mark as Viewed"}
            </button>

            <span style={{ fontSize: "13px", color: "#a1a1aa" }}>
              {isCompleted
                ? "Lecture viewed and quiz passed — module completed!"
                : isViewed
                ? "Lecture marked as viewed. Pass the module quiz (80%+) to complete this module."
                : "Click 'Mark as Viewed' after watching the lecture, then take the quiz."}
            </span>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {isViewed ? (
              <Link to={`/modules/${moduleId}/quiz`} className="btn">
                {isQuizPassed ? "Retake Module Quiz" : "Take Module Quiz →"}
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                disabled
                title="Mark lecture as viewed first"
                style={{ opacity: 0.55, cursor: "not-allowed" }}
              >
                Take Module Quiz (Mark Viewed First)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Reference Notes PDF Card */}
      {pdfUrl && (
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "14px",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#eab308",
                  letterSpacing: "0.7px",
                }}
              >
                LECTURE PDF NOTES • DR. KANTE MURALI (DEPT. OF ECE, NECN)
              </span>
              <h3 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
                Unit {moduleData.unit_number || moduleData.order_index || moduleId} Reference Notes (PDF)
              </h3>
            </div>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              Open PDF Fullscreen ↗
            </a>
          </div>

          <iframe
            src={pdfUrl}
            title="Lecture Reference Notes"
            style={{
              width: "100%",
              height: "540px",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "8px",
              background: "#18181b",
            }}
          />
        </div>
      )}
    </div>
  );
}