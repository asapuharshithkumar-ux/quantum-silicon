import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../lib/api";
import VideoPlayer from "../components/VideoPlayer";
import PdfViewer from "../components/PdfViewer";
import ChatBox from "../components/ChatBox";

export default function Lesson() {
  const { moduleId } = useParams();
  const [data, setData] = useState(null);
  const [doubts, setDoubts] = useState([]);
  const [completingId, setCompletingId] = useState(null);
  const [error, setError] = useState("");

  const loadLesson = useCallback(async () => {
    try {
      const [modData, doubtList] = await Promise.all([
        apiRequest(`/modules/${moduleId}`),
        apiRequest(`/doubts/?module_id=${moduleId}`),
      ]);
      setData(modData);
      setDoubts(doubtList);
    } catch (err) {
      setError(err.message);
    }
  }, [moduleId]);

  useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  async function handleVideoComplete(videoId) {
    setCompletingId(videoId);
    try {
      await apiRequest(`/modules/videos/${videoId}/complete`, { method: "POST" });
      await loadLesson();
    } catch (err) {
      setError(err.message);
    } finally {
      setCompletingId(null);
    }
  }

  if (error) return <div className="container error-text">{error}</div>;
  if (!data) return <div className="container">Loading lesson...</div>;

  return (
    <div className="container">
      <Link to="/modules" style={{ color: "#2563eb", textDecoration: "none" }}>
        ← Back to Modules
      </Link>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "10px" }}>
        <div>
          <h2 style={{ marginBottom: "4px" }}>{data.module.title}</h2>
          <p style={{ color: "#475569", marginTop: 0 }}>{data.module.description}</p>
        </div>

        {data.quiz_unlocked ? (
          <Link to={`/modules/${moduleId}/quiz`} className="btn btn-success">
            Start Module Quiz →
          </Link>
        ) : (
          <button className="btn" disabled>
            Complete Videos to Unlock Quiz
          </button>
        )}
      </div>

      <h3>Lecture Videos</h3>
      {data.videos.map((video) => (
        <VideoPlayer
          key={video.id}
          video={video}
          onComplete={handleVideoComplete}
          completing={completingId === video.id}
        />
      ))}

      <h3>Class PDF Notes</h3>
      {data.materials.length === 0 && <p style={{ color: "#64748b" }}>No PDF notes uploaded yet.</p>}
      {data.materials.map((mat) => (
        <PdfViewer key={mat.id} material={mat} />
      ))}

      <h3>Have a Doubt?</h3>
      <ChatBox
        moduleId={moduleId}
        doubts={doubts}
        onDoubtCreated={(newDoubt) => setDoubts((prev) => [newDoubt, ...prev])}
        onDoubtEscalated={(updated) =>
          setDoubts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
        }
      />
    </div>
  );
}