import { useEffect, useRef, useState } from "react";

function drawFallbackCryostat(ctx, centerX, centerY, height) {
  ctx.save();
  ctx.translate(centerX, centerY - height / 2);
  const scale = height / 540;
  ctx.scale(scale, scale);
  ctx.translate(-190, 0);

  // Top flange
  ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
  ctx.fillRect(75, 16, 230, 14);
  ctx.fillRect(95, 30, 190, 10);

  // Vertical support struts & coaxial lines
  ctx.strokeStyle = "rgba(251, 191, 36, 0.28)";
  ctx.lineWidth = 2;
  [108, 128, 148, 168, 190, 212, 232, 252, 272].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x, 450);
    ctx.stroke();
  });

  // Golden cryogenic stages (50K -> 4K -> Still -> Cold -> Mixing Chamber)
  const stages = [
    { y: 105, rx: 108 },
    { y: 195, rx: 98 },
    { y: 285, rx: 88 },
    { y: 365, rx: 78 },
    { y: 435, rx: 68 },
  ];

  stages.forEach((st) => {
    ctx.fillStyle = "rgba(234, 179, 8, 0.32)";
    ctx.strokeStyle = "rgba(253, 230, 138, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(190, st.y, st.rx, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Bottom QPU shield
  ctx.fillStyle = "rgba(234, 179, 8, 0.35)";
  ctx.fillRect(156, 448, 68, 54);
  ctx.restore();
}

export default function CertificateGenerator({
  studentName = "Student Name",
  rollNumber = "",
  moduleTitle = "Quantum Technology Module",
  score = 0,
  totalQuestions = 0,
}) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  const percentage =
    totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const W = 1600;
    const H = 1130;
    canvas.width = W;
    canvas.height = H;

    function renderBlueprint(fridgeImg) {
      // 1. Obsidian Base (#121212) + Subtle Indigo Ambient Glow
      ctx.fillStyle = "#121212";
      ctx.fillRect(0, 0, W, H);

      const bgGlow = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 820);
      bgGlow.addColorStop(0, "rgba(67, 56, 202, 0.22)");
      bgGlow.addColorStop(0.55, "rgba(24, 24, 27, 0.65)");
      bgGlow.addColorStop(1, "#121212");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, W, H);

      // 2. Centered Golden Dilution Refrigerator Overlay
      // Using "screen" blend mode drops the photo's black background so only the golden cryostat glows in the center
      ctx.save();
      if (fridgeImg) {
        const targetH = H * 0.88;
        const scale = targetH / fridgeImg.height;
        const drawW = fridgeImg.width * scale;
        const drawH = targetH;
        const drawX = (W - drawW) / 2;
        const drawY = (H - drawH) / 2;

        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.38;
        ctx.drawImage(fridgeImg, drawX, drawY, drawW, drawH);
      } else {
        drawFallbackCryostat(ctx, W / 2, H / 2, H * 0.86);
      }
      ctx.restore();

      // 3. Soft Center Readability Mask so Gold & White Typography Pops Clearly
      const textReadabilityMask = ctx.createRadialGradient(
        W / 2,
        H / 2,
        120,
        W / 2,
        H / 2,
        760
      );
      textReadabilityMask.addColorStop(0, "rgba(18, 18, 18, 0.56)");
      textReadabilityMask.addColorStop(0.7, "rgba(18, 18, 18, 0.42)");
      textReadabilityMask.addColorStop(1, "rgba(18, 18, 18, 0.84)");
      ctx.fillStyle = textReadabilityMask;
      ctx.fillRect(0, 0, W, H);

      // 4. Built-in Certificate Blueprint Frame (Double Gold Borders + Corner Circuit Brackets)
      const goldGrad = ctx.createLinearGradient(0, 0, W, H);
      goldGrad.addColorStop(0, "#ca8a04");
      goldGrad.addColorStop(0.5, "#fde68a");
      goldGrad.addColorStop(1, "#eab308");

      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 5;
      ctx.strokeRect(34, 34, W - 68, H - 68);

      ctx.strokeStyle = "rgba(234, 179, 8, 0.42)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(52, 52, W - 104, H - 104);

      // Corner L-brackets & Qubit Nodes
      const bracketLen = 46;
      const inset = 68;
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 3;
      const cornerCoords = [
        [inset, inset, 1, 1],
        [W - inset, inset, -1, 1],
        [inset, H - inset, 1, -1],
        [W - inset, H - inset, -1, -1],
      ];
      cornerCoords.forEach(([x, y, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * bracketLen, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * bracketLen);
        ctx.stroke();

        ctx.fillStyle = "#fde68a";
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      });

      // 5. Institutional Header
      ctx.textAlign = "center";
      ctx.fillStyle = "#eab308";
      ctx.font = "700 22px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("NARAYANA ENGINEERING COLLEGE • NELLORE", W / 2, 122);

      ctx.fillStyle = "#d4d4d8";
      ctx.font = "600 16px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(
        "DEPARTMENT OF ELECTRONICS & COMMUNICATION ENGINEERING",
        W / 2,
        154
      );

      // Quantum Silicon Indigo Badge
      ctx.fillStyle = "rgba(67, 56, 202, 0.42)";
      ctx.strokeStyle = "#818cf8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 205, 180, 410, 38, 19);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 15px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("QUANTUM SILICON  •  |ψ⟩ = α|0⟩ + β|1⟩", W / 2, 205);

      // 6. Main Certificate Heading
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 54px Georgia, 'Times New Roman', serif";
      ctx.fillText("CERTIFICATE OF EXCELLENCE", W / 2, 294);

      // Gold Accent Line under Title
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 250, 320);
      ctx.lineTo(W / 2 + 250, 320);
      ctx.stroke();

      // 7. Recipient Name & Achievement Details
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "italic 24px Georgia, serif";
      ctx.fillText("This certificate is proudly presented to", W / 2, 384);

      const displayName = (studentName || "Student").toUpperCase();
      ctx.fillStyle = "#fde68a";
      ctx.font = "700 56px Georgia, 'Times New Roman', serif";
      ctx.fillText(displayName, W / 2, 464);

      const lineW = Math.min(ctx.measureText(displayName).width + 90, 980);
      ctx.strokeStyle = "rgba(234, 179, 8, 0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - lineW / 2, 484);
      ctx.lineTo(W / 2 + lineW / 2, 484);
      ctx.stroke();

      if (rollNumber) {
        ctx.fillStyle = "#e4e4e7";
        ctx.font = "600 21px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(`University Roll No: ${rollNumber}`, W / 2, 526);
      }

      ctx.fillStyle = "#d4d4d8";
      ctx.font = "400 23px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(
        "for successfully completing the curriculum module and passing the assessment in",
        W / 2,
        590
      );

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 32px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(moduleTitle, W / 2, 646);

      // Score Pill
      ctx.fillStyle = "rgba(234, 179, 8, 0.16)";
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 245, 678, 490, 44, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fde68a";
      ctx.font = "700 22px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(
        `Grade Achieved: ${percentage}%  (${score} / ${totalQuestions} Correct)`,
        W / 2,
        707
      );

      // 8. Footer: Date, Center Gold Seal, HOD Signature
      const issueDate = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
      const certId = `QS-NEC-${new Date().getFullYear()}-${String(
        (rollNumber || displayName).length * 149 + percentage
      ).padStart(4, "0")}`;

      // Left: Date & Verification ID
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 20px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(issueDate, 140, 935);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(140, 952);
      ctx.lineTo(440, 952);
      ctx.stroke();

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "600 16px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("Date of Issue", 140, 980);
      ctx.fillText(`Certificate ID: ${certId}`, 140, 1006);

      // Center: Metallic Gold Seal
      ctx.textAlign = "center";
      ctx.beginPath();
      ctx.arc(W / 2, 945, 60, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(234, 179, 8, 0.16)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#eab308";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(W / 2, 945, 50, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(253, 230, 138, 0.55)";
      ctx.stroke();

      ctx.fillStyle = "#fde68a";
      ctx.font = "800 26px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("QS", W / 2, 944);
      ctx.font = "700 11px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("CERTIFIED", W / 2, 966);

      // Right: HOD Signature
      ctx.textAlign = "right";
      ctx.fillStyle = "#fde68a";
      ctx.font = "italic 23px Georgia, serif";
      ctx.fillText("Head of Department", W - 140, 935);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(W - 460, 952);
      ctx.lineTo(W - 140, 952);
      ctx.stroke();

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "600 16px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("Department of ECE", W - 140, 980);
      ctx.fillText("Narayana Engineering College", W - 140, 1006);

      setReady(true);
    }

    const img = new Image();
    img.src = "/images/quantum-fridge.jpg";
    img.onload = () => renderBlueprint(img);
    img.onerror = () => renderBlueprint(null);
  }, [studentName, rollNumber, moduleTitle, score, totalQuestions, percentage]);

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const safeName = studentName.trim().replace(/\s+/g, "_") || "Student";
    const link = document.createElement("a");
    link.download = `Quantum_Silicon_Certificate_${safeName}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div
      className="card"
      style={{
        marginTop: "20px",
        borderColor: "rgba(234, 179, 8, 0.5)",
        background: "#18181b",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "16px",
        }}
      >
        <div>
          <span className="badge badge-green" style={{ marginBottom: "6px" }}>
            Passed ({percentage}%) • Certificate Unlocked
          </span>
          <h3 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            Quantum Silicon Certificate of Excellence
          </h3>
        </div>

        <button
          type="button"
          className="btn btn-success"
          onClick={handleDownload}
          disabled={!ready}
        >
          Download Certificate (PNG) ↓
        </button>
      </div>

      <div
        style={{
          border: "1px solid rgba(234, 179, 8, 0.3)",
          borderRadius: "10px",
          overflow: "hidden",
          background: "#121212",
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "auto", display: "block" }}
        />
      </div>
    </div>
  );
}