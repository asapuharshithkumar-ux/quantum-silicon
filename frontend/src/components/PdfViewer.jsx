export default function PdfViewer({ material }) {
  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
        <h3 style={{ margin: 0 }}>{material.title}</h3>
        {material.signed_url && (
          <a href={material.signed_url} target="_blank" rel="noreferrer" className="btn btn-secondary">
            Open PDF in New Tab
          </a>
        )}
      </div>

      {material.signed_url ? (
        <iframe
          src={material.signed_url}
          title={material.title}
          style={{ width: "100%", height: "520px", border: "1px solid #cbd5e1", borderRadius: "8px" }}
        />
      ) : (
        <p className="error-text">PDF link unavailable.</p>
      )}
    </div>
  );
}