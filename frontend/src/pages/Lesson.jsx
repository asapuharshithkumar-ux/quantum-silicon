import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

const UNIT1_FALLBACK_VIDEO = "https://www.youtube.com/embed/8H5jdkVIpPc";
const UNIT1_FALLBACK_PDF = "/docs/module1_notes.pdf";

function getEmbedUrl(videoObj, isUnit1) {
  const raw =
    videoObj?.resolved_video_url ||
    videoObj?.youtube_url ||
    videoObj?.video_url ||
    videoObj?.embed_url ||
    videoObj?.youtube_link ||
    videoObj?.url ||
    videoObj?.link ||
    videoObj?.youtube_id ||
    videoObj?.video_id ||
    "";

  const trimmed = String(raw).trim();
  if (!trimmed) {
    return isUnit1 ? UNIT1_FALLBACK_VIDEO : "";
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return `https://www.youtube.com/embed/${trimmed}`;
  }

  try {
    if (trimmed.includes("youtube.com/embed/")) return trimmed;
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.replace("/", "").split("/")[0];
      return id ? `https://www.youtube.com/embed/${id}` : trimmed;
    }
    const v = url.searchParams.get("v");
    if (v) return `https://www.youtube.com/embed/${v}`;
    if (url.pathname.includes("/shorts/")) {
      const id = url.pathname.split("/shorts/")[1]?.split("/")[0];
      return id ? `https://www.youtube.com/embed/${id}` : trimmed;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}

export default function Lesson() {
  const { moduleId } = useParams();
  const [lesson, setLesson] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [selectedPdfIdx, setSelectedPdfIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    try {
      sessionStorage.removeItem(`qs_lesson_cache_${moduleId}`);
      sessionStorage.removeItem(`qs_lesson_v2_${moduleId}`);
    } catch {
      // Ignore storage errors
    }

    setLoading(true);
    apiRequest(`/modules/${moduleId}`)
      .then((data) => {
        if (!active) return;
        setLesson(data);
        setSelectedPdfIdx(0);
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Unable to load lesson.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [moduleId]);

  async function handleMarkComplete(videoId) {
    setMarking(true);
    setError("");
    try {
      await apiRequest(`/modules/${moduleId}/videos/${videoId}/complete`, {
        method: "POST",
      });

      setLesson((prev) => {
        if (!prev) return prev;
        const updatedVideos = (prev.videos || []).map((v) =>
          String(v.id) === String(videoId) ? { ...v, completed: true } : v
        );
        try {
          sessionStorage.removeItem("qs_modules_cache");
        } catch {
          // Ignore storage errors
        }
        return { ...prev, videos: updatedVideos };
      });
    } catch (err) {
      setError(err.message || "Could not update video progress.");
    } finally {
      setMarking(false);
    }
  }

  if (loading && !lesson) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#eab308" }}>
          Loading module video and PDF notes...
        </div>
      </div>
    );
  }

  if (error && !lesson) {
    return (
      <div className="container">
        <div className="error-text">{error}</div>
        <Link to="/modules" className="btn btn-secondary">
          ← Back to Modules
        </Link>
      </div>
    );
  }

  const isUnit1 =
    Number(lesson?.order_index) === 1 ||
    String(lesson?.title || "")
      .toLowerCase()
      .includes("introduction to quantum theory");

  const videos = lesson?.videos || [];
  const notes = lesson?.notes || [];
  const activeVideo = videos[selectedIdx] || videos[0] || null;
  const activeNote = notes[selectedPdfIdx] || notes[0] || null;
  const completedCount = videos.filter((v) => v.completed).length;
  const allCompleted = videos.length > 0 && completedCount >= videos.length;
  const embedUrl = getEmbedUrl(activeVideo, isUnit1);

  const rawPdfUrl =
    activeNote?.resolved_pdf_url ||
    activeNote?.pdf_url ||
    activeNote?.file_url ||
    activeNote?.document_url ||
    activeNote?.url ||
    lesson?.pdf_url ||
    (isUnit1 ? UNIT1_FALLBACK_PDF : "");

  return (
    <div className="container">
      {/* Top Header */}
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
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308", letterSpacing: "0.8px" }}>
            MODULE LECTURES • {completedCount} / {videos.length} COMPLETED
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            {lesson?.title || "Introduction to Quantum Theory and Technologies"}
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/modules" className="btn btn-secondary">
            ← All Modules
          </Link>
          <Link to="/help-desk" className="btn">
            Ask AI Help Desk
          </Link>
          {allCompleted && (
            <Link to={`/modules/${moduleId}/quiz`} className="btn btn-success">
              Take Module Quiz →
            </Link>
          )}
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      {/* Main Column: YouTube Video on Top + Embedded PDF Directly Down Below */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: videos.length > 1 ? "1.65fr 0.8fr" : "1fr",
          gap: "20px",
          alignItems: "start",
        }}
      >
        <div className="card" style={{ marginBottom: 0 }}>
          {/* 1. YouTube Video Section */}
          <div
            style={{
              position: "relative",
              paddingBottom: "56.25%",
              height: 0,
              overflow: "hidden",
              borderRadius: "10px",
              background: "#09090b",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            {embedUrl ? (
              <iframe
                src={embedUrl}
                title={activeVideo?.title || lesson?.title || "Lecture Video"}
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
            ) : (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#a1a1aa",
                  padding: "20px",
                  textAlign: "center",
                }}
              >
                No YouTube link configured for this module yet.
              </div>
            )}
          </div>

          {activeVideo && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "16px",
                paddingBottom: "20px",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div>
                <h3 style={{ margin: "0 0 4px 0", color: "#ffffff" }}>
                  {activeVideo.title}
                </h3>
                <span style={{ fontSize: "13px", color: "#a1a1aa" }}>
                  {activeVideo.completed
                    ? "Lecture marked as completed ✓"
                    : "Watch this lecture and mark complete to unlock the quiz"}
                </span>
              </div>

              {activeVideo.completed ? (
                <span className="badge badge-green">Completed ✓</span>
              ) : (
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={marking}
                  onClick={() => handleMarkComplete(activeVideo.id)}
                >
                  {marking ? "Saving..." : "Mark Video Completed ✓"}
                </button>
              )}
            </div>
          )}

          {/* 2. Embedded PDF Notes Directly Underneath the YouTube Video */}
          <div style={{ marginTop: "22px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#eab308", letterSpacing: "0.8px" }}>
                  LECTURE PDF NOTES • DR. KANTE MURALI (DEPT. OF ECE, NECN)
                </span>
                <h3 style={{ margin: "4px 0 0 0", color: "#ffffff", fontSize: "18px" }}>
                  {activeNote?.title || "Unit 1 Reference Notes (PDF)"}
                </h3>
              </div>

              {rawPdfUrl && (
                <a
                  href={rawPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-success"
                  style={{ fontSize: "12px", padding: "6px 12px" }}
                >
                  Open PDF Fullscreen ↗
                </a>
              )}
            </div>

            {notes.length > 1 && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                {notes.map((n, idx) => (
                  <button
                    key={n.id || idx}
                    type="button"
                    className={`method-pill ${idx === selectedPdfIdx ? "active" : ""}`}
                    style={{ flex: "none" }}
                    onClick={() => setSelectedPdfIdx(idx)}
                  >
                    {n.title || `PDF ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}

            {rawPdfUrl ? (
              <div
                style={{
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: "1px solid rgba(234, 179, 8, 0.3)",
                  background: "#09090b",
                  height: "680px",
                }}
              >
                <iframe
                  src={rawPdfUrl}
                  title={activeNote?.title || "Unit 1 Reference Notes"}
                  style={{ width: "100%", height: "100%", border: 0 }}
                />
              </div>
            ) : (
              <div
                style={{
                  padding: "16px",
                  borderRadius: "8px",
                  background: "#09090b",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "#a1a1aa",
                  fontSize: "14px",
                }}
              >
                No PDF notes configured for this module yet.
              </div>
            )}
          </div>
        </div>

        {/* Playlist Sidebar (when module has multiple videos) */}
        {videos.length > 1 && (
          <div className="card" style={{ marginBottom: 0 }}>
            <h4 style={{ marginTop: 0, marginBottom: "14px", color: "#eab308" }}>
              Module Lectures ({videos.length})
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {videos.map((v, idx) => {
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    style={{
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: "8px",
                      border: isSelected
                        ? "1px solid #eab308"
                        : "1px solid rgba(255,255,255,0.1)",
                      background: isSelected ? "rgba(234, 179, 8, 0.12)" : "#09090b",
                      color: "#f4f4f5",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span style={{ fontSize: "14px", fontWeight: 600 }}>
                      {idx + 1}. {v.title}
                    </span>
                    <span style={{ fontSize: "12px", color: v.completed ? "#86efac" : "#a1a1aa" }}>
                      {v.completed ? "✓" : "Play"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}