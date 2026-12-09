export default function VideoPlayer({ video, onComplete, completing }) {
  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
        <h3 style={{ margin: 0 }}>{video.title}</h3>
        <span className={`badge ${video.completed ? "badge-green" : "badge-amber"}`}>
          {video.completed ? "Completed" : "Not Watched"}
        </span>
      </div>

      <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", borderRadius: "8px" }}>
        <iframe
          src={`https://www.youtube.com/embed/${video.youtube_video_id}`}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", border: 0 }}
        />
      </div>

      <div style={{ marginTop: "12px", textAlign: "right" }}>
        <button
          className={`btn ${video.completed ? "btn-success" : ""}`}
          disabled={video.completed || completing}
          onClick={() => onComplete(video.id)}
        >
          {video.completed ? "Watched ✓" : completing ? "Saving..." : "Mark Video as Completed"}
        </button>
      </div>
    </div>
  );
}