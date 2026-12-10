import { Link } from "react-router-dom";
import PublicNavbar from "../components/PublicNavbar";
import {
  BlochSphereArt,
  QuantumCircuitArt,
  DilutionRefrigeratorArt,
} from "../components/QuantumArtwork";

export function LearnPage({ profile }) {
  const curriculum = [
    {
      unit: "MODULE 01",
      title: "Foundations of Quantum Mechanics",
      topics:
        "Blackbody radiation, ultraviolet catastrophe, Planck's quantum hypothesis, photoelectric effect, and de Broglie matter waves.",
      badge: "Video + PDF + AI Notes",
    },
    {
      unit: "MODULE 02",
      title: "Qubits, Superposition & Bloch Sphere",
      topics:
        "Dirac bra-ket notation |ψ⟩ = α|0⟩ + β|1⟩, probability amplitudes, measurement collapse, and single-qubit state visualization.",
      badge: "Interactive Lab Ready",
    },
    {
      unit: "MODULE 03",
      title: "Quantum Gates & Entanglement Circuits",
      topics:
        "Pauli-X/Y/Z, Hadamard (H), CNOT gates, Bell states, quantum teleportation protocols, and decoherence mitigation.",
      badge: "Certification Track",
    },
  ];

  return (
    <div className="pub-shell">
      <PublicNavbar profile={profile} />
      <div className="pub-section">
        <div className="pub-split-banner">
          <div>
            <span className="pub-eyebrow">CURRICULUM &amp; CERTIFICATION</span>
            <h1 style={{ fontSize: "36px", margin: "10px 0 14px 0" }}>
              Structured Quantum Learning Path
            </h1>
            <p style={{ color: "#cbd5e1", lineHeight: 1.65, maxWidth: "560px" }}>
              Every module pairs curated video lectures with department-approved
              PDF notes, an AI teaching assistant anchored to exact page
              citations, and sequential quiz assessments.
            </p>
            <div style={{ marginTop: "22px" }}>
              <Link
                to={profile ? "/modules" : "/login"}
                className="pub-cta-purple"
              >
                {profile ? "Go to My Modules" : "Sign In to Start Learning"}
              </Link>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <BlochSphereArt />
          </div>
        </div>

        <div className="pub-cards-grid" style={{ marginTop: "28px" }}>
          {curriculum.map((item) => (
            <div key={item.unit} className="pub-dark-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "12px",
                }}
              >
                <span className="pub-card-num" style={{ marginBottom: 0 }}>
                  {item.unit}
                </span>
                <span className="pub-gold-pill">{item.badge}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.topics}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CommunityPage({ profile }) {
  return (
    <div className="pub-shell">
      <PublicNavbar profile={profile} />
      <div className="pub-section">
        <span className="pub-eyebrow">STUDENT &amp; RESEARCH COMMUNITY</span>
        <h1 style={{ fontSize: "36px", margin: "10px 0 14px 0" }}>
          Collaborative Quantum Ecosystem at NEC
        </h1>
        <p style={{ color: "#cbd5e1", maxWidth: "660px", lineHeight: 1.65 }}>
          Connecting B.Tech Electronics &amp; Communication Engineering students,
          faculty mentors, and quantum computing enthusiasts through peer
          discussions, guided problem solving, and live doubt escalation.
        </p>

        <div className="pub-cards-grid" style={{ marginTop: "28px" }}>
          <div className="pub-dark-card">
            <div className="pub-card-num">24/7</div>
            <h3>AI-Assisted Peer Study Desk</h3>
            <p>
              Students query complex derivations from unit notes anytime and
              share verified explanations backed by syllabus page numbers.
            </p>
          </div>
          <div className="pub-dark-card">
            <div className="pub-card-num">ECE</div>
            <h3>Department Quantum Study Circle</h3>
            <p>
              Weekly problem-solving sprints covering quantum hardware,
              semiconductor qubits, and GATE-oriented quantum fundamentals.
            </p>
          </div>
          <div className="pub-dark-card">
            <div className="pub-card-num">LIVE</div>
            <h3>Faculty-Verified Knowledge Base</h3>
            <p>
              Questions escalated by students are answered directly by the HOD
              and archived so the entire batch benefits from official solutions.
            </p>
          </div>
        </div>

        <div className="pub-split-banner" style={{ marginTop: "28px" }}>
          <div>
            <h3>Have a Quantum Concept Question?</h3>
            <p style={{ color: "#cbd5e1", marginBottom: "18px" }}>
              Sign in with your university roll number to test the RAG AI Help
              Desk or escalate your question to the HOD.
            </p>
            <Link
              to={profile ? "/help-desk" : "/login"}
              className="pub-cta-purple"
            >
              Launch AI Help Desk
            </Link>
          </div>
          <QuantumCircuitArt />
        </div>
      </div>
    </div>
  );
}

export function InstitutionsPage({ profile }) {
  return (
    <div className="pub-shell">
      <PublicNavbar profile={profile} />
      <div className="pub-section">
        <span className="pub-eyebrow">FOR INSTITUTIONS &amp; DEPARTMENTS</span>
        <h1 style={{ fontSize: "36px", margin: "10px 0 14px 0" }}>
          Academic Governance &amp; HOD Oversight
        </h1>
        <p style={{ color: "#cbd5e1", maxWidth: "680px", lineHeight: 1.65 }}>
          Built specifically for engineering departments to deliver standardized
          quantum coursework while keeping faculty in full control of quiz
          approval, student progress analytics, and doubt resolution.
        </p>

        <div className="pub-cards-grid" style={{ marginTop: "28px" }}>
          <div className="pub-dark-card">
            <div className="pub-card-num">01</div>
            <h3>HOD Escalation Inbox</h3>
            <p>
              When a student clicks &ldquo;Still have a doubt? Ask the HOD&rdquo;,
              the platform logs the AI&apos;s prior response and notifies the HOD
              immediately for direct faculty reply.
            </p>
          </div>
          <div className="pub-dark-card">
            <div className="pub-card-num">02</div>
            <h3>MCQ Question Bank Governance</h3>
            <p>
              Faculty can author, review, and toggle approval status on module
              quiz questions before students can attempt graded evaluations.
            </p>
          </div>
          <div className="pub-dark-card">
            <div className="pub-card-num">03</div>
            <h3>Real-Time Cohort Scoreboard</h3>
            <p>
              Track roll-number-wise quiz attempts, completion rates, and module
              readiness across the entire ECE batch from one dashboard.
            </p>
          </div>
        </div>

        <div style={{ marginTop: "28px" }}>
          <Link
            to={profile?.role === "hod" ? "/hod" : "/login"}
            className="pub-cta-purple"
          >
            Access HOD / Faculty Portal
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AboutPage({ profile }) {
  return (
    <div className="pub-shell">
      <PublicNavbar profile={profile} />
      <div className="pub-section">
        <div className="pub-split-banner">
          <div>
            <span className="pub-eyebrow">ABOUT QUANTUM SILICON</span>
            <h1 style={{ fontSize: "36px", margin: "10px 0 14px 0" }}>
              Bridging Classical ECE &amp; Quantum Engineering
            </h1>
            <p style={{ color: "#cbd5e1", lineHeight: 1.65 }}>
              Quantum Silicon is an academic initiative developed for the
              Department of Electronics &amp; Communication Engineering at
              Narayana Engineering College, Nellore. It combines modern vector
              retrieval (RAG) with structured video and PDF learning so
              students master quantum concepts with zero guesswork.
            </p>

            <div className="pub-tech-tags">
              <span>React + Vite</span>
              <span>FastAPI</span>
              <span>Supabase pgvector</span>
              <span>Gemini 2.5 Flash RAG</span>
              <span>Role-Based Auth</span>
            </div>

            <div style={{ marginTop: "24px" }}>
              <Link
                to={profile ? "/modules" : "/login"}
                className="pub-cta-purple"
              >
                Enter Learning Platform
              </Link>
            </div>
          </div>

          <div style={{ maxWidth: "260px", margin: "0 auto" }}>
            <DilutionRefrigeratorArt />
          </div>
        </div>
      </div>
    </div>
  );
}