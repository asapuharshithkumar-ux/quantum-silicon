import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import httpx
from fastapi import APIRouter, Body, Depends, HTTPException
from google import genai
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()

SYLLABUS_CONTEXT = """
Course: Introduction to Quantum Technologies and Applications (JNTUA III B.Tech I Sem, Dept. of ECE, Narayana Engineering College, Nellore — Dr. Kante Murali).
- Unit I (Introduction to Quantum Theory & Technologies): Classical vs. quantum mechanics (determinism vs. probability, phase space vs. Hilbert space), Planck's quantum theory (E = h*nu), Schrödinger wave equation, particle in a 1D box, Heisenberg's Uncertainty Principle (Delta x * Delta p >= h_bar/2), superposition, wave function collapse & observer effect, electrons/photons/atoms, Quantum Computing, Quantum Communication (QKD), Quantum Sensing, and India's National Quantum Mission (NQM).
- Unit II (Theoretical Structure of Quantum Information Systems): Classical bit vs. Qubit (|psi> = alpha|0> + beta|1>, |alpha|^2 + |beta|^2 = 1), No-Cloning Theorem, Bloch Sphere representation (|psi> = cos(theta/2)|0> + exp(i*phi)*sin(theta/2)|1>), spin-1/2 electron qubits, photon polarization qubits (|H>, |V>), quantum measurement and state collapse.
- Unit III (Building a Quantum Computer – Theoretical Challenges & Requirements): Core components (qubits, quantum gates like Pauli-X/Y/Z, Hadamard, CNOT, circuits, measurement, control electronics, dilution refrigerators), decoherence (dephasing T2, amplitude damping), quantum noise (thermal, gate, measurement, crosstalk) and mitigation (dynamical decoupling, pulse shaping), conditions for a functional quantum system (Isolation, Error Management, Scalability, Stability), Quantum Error Correction (logical vs. physical qubits, syndrome measurements), hardware platforms (Superconducting circuits with Josephson junctions at ~20 mK, Trapped Ions with lasers, Photonics at room temperature), and quantum software (Qiskit, Cirq, Braket, Q#).
"""


def _get_hod_emails() -> list[str]:
    emails: list[str] = []
    env_hod = str(os.getenv("HOD_EMAIL") or "").strip()
    if env_hod:
        for addr in env_hod.split(","):
            clean = addr.strip()
            if "@" in clean and clean not in emails:
                emails.append(clean)

    try:
        res = supabase.table("profiles").select("email, role").ilike("role", "hod").execute()
        for row in res.data or []:
            addr = str(row.get("email") or "").strip()
            if "@" in addr and addr not in emails:
                emails.append(addr)
    except Exception:
        pass
    return emails


def _send_hod_notification(
    student_name: str,
    roll_number: str,
    student_email: str,
    module_title: str,
    question: str,
    ai_answer: str = "",
) -> tuple[bool, str]:
    recipients = _get_hod_emails()
    if not recipients:
        return False, "No HOD email configured."

    subject = f"[Quantum Silicon] Student Doubt Escalated — {student_name} ({roll_number or 'ECE'})"
    text_body = (
        f"Hello HOD,\n\n"
        f"A student has escalated a doubt on the Quantum Silicon Academic Portal:\n\n"
        f"Student Name : {student_name}\n"
        f"Roll Number  : {roll_number or 'N/A'}\n"
        f"Student Email: {student_email or 'N/A'}\n"
        f"Module       : {module_title or 'General / Unit 1'}\n\n"
        f"Student Question:\n{question}\n\n"
        f"Gemini AI Response:\n{ai_answer or 'Escalated directly to HOD'}\n\n"
        f"Reply in the HOD Dashboard:\nhttps://quantum-silicon.vercel.app/hod\n"
    )

    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e4e4e7; border-radius: 10px; padding: 20px;">
      <h2 style="color: #b45309; margin-top: 0;">Quantum Silicon — New Student Doubt</h2>
      <p>A student has escalated a doubt requiring HOD review:</p>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        <tr><td style="padding: 6px; font-weight: bold;">Student:</td><td style="padding: 6px;">{student_name} ({roll_number or 'ECE'})</td></tr>
        <tr><td style="padding: 6px; font-weight: bold;">Email:</td><td style="padding: 6px;">{student_email or 'N/A'}</td></tr>
        <tr><td style="padding: 6px; font-weight: bold;">Module:</td><td style="padding: 6px;">{module_title or 'General / Unit 1'}</td></tr>
      </table>
      <div style="background: #fefce8; border-left: 4px solid #eab308; padding: 12px; margin-bottom: 14px;">
        <strong>Question:</strong><br/>{question}
      </div>
      {f'<div style="background: #f4f4f5; padding: 12px; border-radius: 6px; margin-bottom: 16px;"><strong>Gemini AI Answer:</strong><br/>{ai_answer}</div>' if ai_answer else ''}
      <a href="https://quantum-silicon.vercel.app/hod" style="display: inline-block; background: #eab308; color: #000; font-weight: bold; padding: 10px 18px; border-radius: 6px; text-decoration: none;">
        Reply in HOD Dashboard →
      </a>
    </div>
    """

    brevo_key = str(os.getenv("BREVO_API_KEY") or "").strip()
    sender_email = str(os.getenv("SENDER_EMAIL") or os.getenv("SMTP_EMAIL") or "").strip()
    if brevo_key and sender_email:
        try:
            resp = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": brevo_key, "Content-Type": "application/json"},
                json={
                    "sender": {"name": "Quantum Silicon Portal", "email": sender_email},
                    "to": [{"email": r} for r in recipients],
                    "subject": subject,
                    "htmlContent": html_body,
                    "textContent": text_body,
                },
                timeout=12.0,
            )
            if 200 <= resp.status_code < 300:
                return True, f"Sent via Brevo API to {', '.join(recipients)}"
            return False, f"Brevo error {resp.status_code}: {resp.text}"
        except Exception as exc:
            return False, f"Brevo request failed: {exc}"

    smtp_email = str(os.getenv("SMTP_EMAIL") or "").strip()
    smtp_pass = str(os.getenv("SMTP_PASSWORD") or "").strip()
    if smtp_email and smtp_pass:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"Quantum Silicon Portal <{smtp_email}>"
            msg["To"] = ", ".join(recipients)
            msg.attach(MIMEText(text_body, "plain"))
            msg.attach(MIMEText(html_body, "html"))
            with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=10) as server:
                server.login(smtp_email, smtp_pass)
                server.sendmail(smtp_email, recipients, msg.as_string())
            return True, f"Sent via SMTP to {', '.join(recipients)}"
        except Exception as exc:
            return False, f"SMTP failed: {exc}"

    return False, "No email provider configured."


def _generate_gemini_answer(question: str, module_title: str) -> tuple[str, str]:
    gemini_key = str(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not gemini_key:
        return (
            "GEMINI_API_KEY is not configured on Render yet. Add GEMINI_API_KEY in Render Environment Variables, or click 'Escalate to HOD' below.",
            "unconfigured",
        )

    prompt = (
        f"You are the Quantum Silicon AI Academic Assistant for III B.Tech ECE students at "
        f"Narayana Engineering College, Nellore (JNTUA Syllabus).\n\n"
        f"Syllabus Reference:\n{SYLLABUS_CONTEXT}\n\n"
        f"Selected Module: {module_title}\n"
        f"Student Message: {question}\n\n"
        f"Instructions:\n"
        f"- If the student says 'hi', 'hello', or sends a greeting, reply warmly and briefly introduce yourself as the Quantum Silicon AI Assistant ready to help with Unit I, Unit II, and Unit III doubts.\n"
        f"- Otherwise, give a clear, accurate, step-by-step engineering explanation aligned with the JNTUA syllabus, including equations or hardware comparisons where helpful (150–250 words)."
    )

    client = genai.Client(api_key=gemini_key)
    candidate_models = [
        "gemini-3.8-flash",
        "gemini-3.5-flash",
        "gemini-3-flash",
        "gemini-3.0-flash",
        "gemini-2.5-flash",
    ]

    last_err = ""
    tried = set()

    for model_name in candidate_models:
        tried.add(model_name)
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            if response and response.text:
                return response.text.strip(), model_name
        except Exception as exc:
            last_err = str(exc)
            continue

    try:
        discovered = []
        for m in client.models.list():
            m_name = str(getattr(m, "name", "") or "").replace("models/", "")
            if not m_name or m_name in tried or "gemini" not in m_name.lower():
                continue
            if any(skip in m_name.lower() for skip in ("embedding", "imagen", "veo", "aqa", "tts", "audio", "robotics")):
                continue
            discovered.append(m_name)

        discovered.sort(key=lambda n: ("flash" not in n.lower(), n))
        for model_name in discovered[:4]:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                )
                if response and response.text:
                    return response.text.strip(), model_name
            except Exception as exc:
                last_err = str(exc)
                continue
    except Exception as list_exc:
        if not last_err:
            last_err = str(list_exc)

    return (
        f"Gemini AI could not generate a response right now ({last_err or 'API error'}). "
        f"Click 'Escalate to HOD' below so Dr. Kante Murali can review your question.",
        "error",
    )


@router.get("")
@router.get("/")
@router.get("/my")
def list_student_doubts(current_user: dict = Depends(get_current_user)):
    uid = str(current_user.get("id") or "")
    try:
        res = supabase.table("doubts").select("*").eq("user_id", uid).order("created_at", desc=True).execute()
        return res.data or []
    except Exception:
        try:
            res = supabase.table("doubts").select("*").execute()
            return [r for r in (res.data or []) if str(r.get("user_id") or r.get("student_id")) == uid]
        except Exception:
            return []


@router.post("")
@router.post("/")
@router.post("/ask")
def ask_doubt(payload: dict = Body(...), current_user: dict = Depends(get_current_user)):
    question = str(payload.get("question") or payload.get("doubt_text") or payload.get("query") or "").strip()
    if not question:
        raise HTTPException(status_code=400, detail="Please enter your question.")

    module_id = payload.get("module_id") or None
    module_title = str(payload.get("module_title") or "General / Quantum Technologies")
    escalate_now = bool(payload.get("is_escalated") or payload.get("escalate") or payload.get("ask_hod"))

    if module_id and module_title.startswith("General"):
        try:
            mres = supabase.table("modules").select("title").eq("id", str(module_id)).execute()
            if mres.data:
                module_title = mres.data[0].get("title") or module_title
        except Exception:
            pass

    ai_answer, model_used = _generate_gemini_answer(question, module_title)

    uid = str(current_user.get("id") or "")
    student_name = str(current_user.get("full_name") or "Student")
    roll_number = str(current_user.get("roll_number") or "")
    student_email = str(current_user.get("email") or "")

    saved = {}
    for row_candidate in (
        {
            "user_id": uid,
            "module_id": module_id,
            "question": question,
            "ai_answer": ai_answer,
            "is_escalated": escalate_now,
        },
        {
            "user_id": uid,
            "question": question,
            "ai_answer": ai_answer,
            "is_escalated": escalate_now,
        },
        {
            "student_id": uid,
            "question": question,
            "ai_answer": ai_answer,
            "is_escalated": escalate_now,
        },
    ):
        try:
            ins = supabase.table("doubts").insert(row_candidate).execute()
            if ins.data:
                saved = ins.data[0]
                break
        except Exception:
            continue

    email_sent = False
    email_info = ""
    if escalate_now:
        email_sent, email_info = _send_hod_notification(
            student_name=student_name,
            roll_number=roll_number,
            student_email=student_email,
            module_title=module_title,
            question=question,
            ai_answer=ai_answer,
        )

    return {
        **saved,
        "id": saved.get("id"),
        "question": question,
        "ai_answer": ai_answer,
        "model_used": model_used,
        "is_escalated": escalate_now,
        "email_sent": email_sent,
        "email_status": email_info,
    }


@router.post("/{doubt_id}/escalate")
@router.put("/{doubt_id}/escalate")
def escalate_doubt(doubt_id: str, current_user: dict = Depends(get_current_user)):
    doubt_row = {}
    try:
        res = supabase.table("doubts").select("*").eq("id", str(doubt_id)).execute()
        if res.data:
            doubt_row = res.data[0]
    except Exception:
        pass

    if not doubt_row:
        raise HTTPException(status_code=404, detail="Doubt not found.")

    for update_payload in (
        {"is_escalated": True, "status": "escalated"},
        {"is_escalated": True},
    ):
        try:
            supabase.table("doubts").update(update_payload).eq("id", str(doubt_id)).execute()
            break
        except Exception:
            continue

    module_title = "Quantum Technologies"
    mid = doubt_row.get("module_id")
    if mid:
        try:
            mres = supabase.table("modules").select("title").eq("id", str(mid)).execute()
            if mres.data:
                module_title = mres.data[0].get("title") or module_title
        except Exception:
            pass

    email_sent, email_info = _send_hod_notification(
        student_name=str(current_user.get("full_name") or "Student"),
        roll_number=str(current_user.get("roll_number") or ""),
        student_email=str(current_user.get("email") or ""),
        module_title=module_title,
        question=str(doubt_row.get("question") or doubt_row.get("doubt_text") or ""),
        ai_answer=str(doubt_row.get("ai_answer") or ""),
    )

    return {
        "status": "escalated",
        "id": doubt_id,
        "is_escalated": True,
        "email_sent": email_sent,
        "email_status": email_info,
    }