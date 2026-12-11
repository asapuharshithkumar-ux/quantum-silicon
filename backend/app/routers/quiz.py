from fastapi import APIRouter, Depends, Body, HTTPException
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()

LETTERS = ("A", "B", "C", "D")

UNIT1_SEED_QUESTIONS = [
    {
        "question_text": "How does quantum mechanics fundamentally differ from classical mechanics in predicting physical measurements?",
        "options": [
            "Quantum mechanics predicts probability distributions of outcomes, whereas classical mechanics is deterministic",
            "Classical mechanics uses Hilbert space wavefunctions, whereas quantum mechanics uses Newton's laws for atoms",
            "Quantum mechanics allows exact simultaneous measurement of position and momentum with zero uncertainty",
            "Classical mechanics applies only to photons and electrons inside atomic orbitals",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "According to Heisenberg's Uncertainty Principle, which pair of physical quantities cannot be measured simultaneously with arbitrary precision?",
        "options": [
            "Position and momentum (Delta x * Delta p >= h-bar / 2)",
            "Mass and electric charge",
            "Temperature and refractive index",
            "Voltage and resistance in a DC circuit",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "According to Planck's quantum theory, how is energy emitted or absorbed by atomic systems?",
        "options": [
            "In discrete packets called quanta with energy E = h * nu",
            "As a continuous spectrum where electrons can occupy any energy between levels",
            "Only when Planck's constant h approaches infinity",
            "Without any photon absorption or emission during state transitions",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "What happens to a quantum system in a superposition of states when a measurement is performed?",
        "options": [
            "The wavefunction collapses into a single definite state",
            "The system splits into two identical cloned wavefunctions",
            "Interference patterns become stronger upon direct observation",
            "The particle permanently loses all mass and energy",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "Which domain of quantum technology uses Quantum Key Distribution (QKD) and the no-cloning theorem to detect eavesdropping?",
        "options": [
            "Quantum Communication",
            "Classical Deterministic Routing",
            "Analog Amplitude Modulation",
            "Thermal Cryogenic Cooling",
        ],
        "correct_option_index": 0,
    },
]

UNIT2_SEED_QUESTIONS = [
    {
        "question_text": "What distinguishes a quantum bit (qubit) from a classical bit in Quantum Information Systems?",
        "options": [
            "A qubit can exist in a superposition of |0> and |1> with complex probability amplitudes",
            "A qubit only takes discrete 0V and 5V voltage levels",
            "A qubit allows arbitrary exact copying of unknown states",
            "A qubit has no probabilistic behavior upon measurement",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "For a qubit state |psi> = alpha|0> + beta|1> with |alpha|^2 = 0.25 and |beta|^2 = 0.75, what is the probability of measuring |1>?",
        "options": [
            "0.25",
            "0.75",
            "0.50",
            "1.00",
        ],
        "correct_option_index": 1,
    },
    {
        "question_text": "Which theorem prevents making an exact copy of an arbitrary unknown quantum state?",
        "options": [
            "No-Cloning Theorem",
            "Bloch Theorem",
            "Superdense Coding Theorem",
            "Landauer Principle",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "In the Bloch sphere representation |psi> = cos(theta/2)|0> + exp(i*phi)*sin(theta/2)|1>, what does phi represent?",
        "options": [
            "Relative phase angle between basis states",
            "Total number of physical qubits",
            "Cryogenic operating temperature",
            "Classical clock frequency",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "Which physical systems are highlighted in Unit II for realizing qubits?",
        "options": [
            "Electron spin (spin-1/2) and photon polarization",
            "Vacuum tubes and relay switches",
            "Magnetic tape and optical discs",
            "CMOS logic inverters only",
        ],
        "correct_option_index": 0,
    },
]

UNIT3_SEED_QUESTIONS = [
    {
        "question_text": "Why does adding a Josephson junction to a superconducting circuit make it suitable as a qubit?",
        "options": [
            "It provides nonlinearity so discrete energy levels are unequally spaced",
            "It eliminates the need for low-temperature cooling",
            "It converts analog signals into classical ASCII text",
            "It prevents all photon interactions permanently",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "Which four conditions are listed in Unit III for a functional quantum system?",
        "options": [
            "Isolation, Error Management, Scalability, and Stability",
            "Overclocking, Caching, Threading, and Paging",
            "Compression, Routing, Encryption, and DNS",
            "Rectification, Amplification, Filtering, and Modulation",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "What happens when a qubit interacts with its environment and loses phase coherence?",
        "options": [
            "Decoherence causes quantum superposition/entanglement to decay",
            "The qubit automatically clones itself into ten copies",
            "Gate error rate drops to zero permanently",
            "Room-temperature operation becomes guaranteed",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "How do trapped-ion quantum systems typically compare with superconducting circuits?",
        "options": [
            "Longer coherence times and high fidelity, but slower gate speeds",
            "Faster gate speeds and zero laser or vacuum control needed",
            "Identical coherence time and identical gate speed",
            "No sensitivity to external fields or noise",
        ],
        "correct_option_index": 0,
    },
    {
        "question_text": "What is a key practical challenge for photonic quantum computing platforms?",
        "options": [
            "Photon loss, detection inefficiency, and probabilistic gate operations",
            "Requirement of 0.001 Kelvin liquid helium baths for every photon",
            "Inability to transmit light over optical channels",
            "Lack of polarization or path degrees of freedom",
        ],
        "correct_option_index": 0,
    },
]

UNIT_SEEDS_MAP = {
    1: UNIT1_SEED_QUESTIONS,
    2: UNIT2_SEED_QUESTIONS,
    3: UNIT3_SEED_QUESTIONS,
}


def _to_int(val):
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


def _detect_unit(mod: dict) -> int | None:
    order_idx = _to_int(mod.get("order_index"))
    if order_idx in (1, 2, 3):
        return order_idx
    title = str(mod.get("title") or "").lower()
    if "unit iii" in title or "unit 3" in title or "module 3" in title or "building a quantum computer" in title:
        return 3
    if "unit ii" in title or "unit 2" in title or "module 2" in title or "theoretical structure of quantum" in title:
        return 2
    if "introduction to quantum" in title or "unit i" in title or "unit 1" in title or "module 1" in title:
        return 1
    return None


def _format_question(row: dict, idx: int) -> dict:
    raw_opts = row.get("options")
    if isinstance(raw_opts, list) and raw_opts:
        opts = [str(x) for x in raw_opts]
    else:
        opts = [
            str(row[k])
            for k in ("option_a", "option_b", "option_c", "option_d")
            if row.get(k) is not None and str(row[k]).strip() != ""
        ]

    correct_idx = _to_int(row.get("correct_option_index"))
    if correct_idx is None:
        raw_ans = row.get("correct_option") or row.get("correct_answer") or row.get("answer")
        if raw_ans is not None:
            letter = str(raw_ans).strip().upper()
            if letter in LETTERS:
                correct_idx = LETTERS.index(letter)
            else:
                correct_idx = _to_int(raw_ans)

    if correct_idx is None:
        correct_idx = 0

    q_text = str(row.get("question_text") or row.get("question") or "")
    return {
        "id": row.get("id") or f"q-{idx}",
        "module_id": row.get("module_id"),
        "question": q_text,
        "question_text": q_text,
        "options": opts,
        "option_a": opts[0] if len(opts) > 0 else "",
        "option_b": opts[1] if len(opts) > 1 else "",
        "option_c": opts[2] if len(opts) > 2 else "",
        "option_d": opts[3] if len(opts) > 3 else "",
        "correct_option_index": correct_idx,
        "correct_option": LETTERS[correct_idx] if 0 <= correct_idx < 4 else "A",
    }


def _ensure_five_questions(module_id: str, unit_num: int | None, existing_rows: list[dict]) -> list[dict]:
    questions = [_format_question(r, i) for i, r in enumerate(existing_rows)]
    if unit_num not in (1, 2, 3) or len(questions) >= 5:
        return questions

    seeds = UNIT_SEEDS_MAP.get(unit_num, [])
    seen_texts = {q["question_text"].strip().lower() for q in questions}

    sample_cols: set[str] = set()
    try:
        sample = supabase.table("questions").select("*").limit(1).execute()
        if sample.data:
            sample_cols = set(sample.data[0].keys())
    except Exception:
        pass

    for i, item in enumerate(seeds):
        if len(questions) >= 5:
            break
        if item["question_text"].strip().lower() in seen_texts:
            continue

        opts = item["options"]
        c_idx = item["correct_option_index"]
        c_letter = LETTERS[c_idx]

        candidates = [
            {
                "module_id": module_id,
                "question_text": item["question_text"],
                "options": opts,
                "correct_option_index": c_idx,
                "is_approved": True,
            },
            {
                "module_id": module_id,
                "question": item["question_text"],
                "option_a": opts[0],
                "option_b": opts[1],
                "option_c": opts[2],
                "option_d": opts[3],
                "correct_option": c_letter,
                "is_approved": True,
            },
            {
                "module_id": module_id,
                "question": item["question_text"],
                "option_a": opts[0],
                "option_b": opts[1],
                "option_c": opts[2],
                "option_d": opts[3],
                "correct_option": c_letter,
            },
        ]

        if "option_a" in sample_cols:
            candidates = [candidates[1], candidates[2], candidates[0]]

        saved_row = None
        for payload in candidates:
            try:
                res = supabase.table("questions").insert(payload).execute()
                if res.data:
                    saved_row = res.data[0]
                    break
            except Exception:
                continue

        if saved_row:
            questions.append(_format_question(saved_row, len(questions)))
        else:
            questions.append(
                _format_question({**candidates[0], "id": f"seed-u{unit_num}-{i}"}, len(questions))
            )
        seen_texts.add(item["question_text"].strip().lower())

    return questions


@router.get("/{module_id}/quiz")
def get_module_quiz(module_id: str, current_user: dict = Depends(get_current_user)):
    mod_res = supabase.table("modules").select("*").eq("id", module_id).execute()
    if not mod_res.data:
        raise HTTPException(status_code=404, detail="Module not found")
    mod = mod_res.data[0]
    unit_num = _detect_unit(mod)

    q_res = supabase.table("questions").select("*").eq("module_id", module_id).execute()
    rows = q_res.data or []
    approved = [r for r in rows if r.get("is_approved", True) is not False]

    questions = _ensure_five_questions(module_id, unit_num, approved)

    return {
        "module_id": module_id,
        "module_title": mod.get("title") or f"Module {unit_num or ''}",
        "title": mod.get("title") or f"Module {unit_num or ''}",
        "questions": questions,
    }


@router.post("/{module_id}/quiz/submit")
@router.post("/{module_id}/quiz")
def submit_module_quiz(
    module_id: str,
    payload: dict = Body(...),
    current_user: dict = Depends(get_current_user),
):
    answers = payload.get("answers") or {}
    quiz_data = get_module_quiz(module_id, current_user)
    questions = quiz_data["questions"]
    total = len(questions)

    correct_count = 0
    for q in questions:
        qid = str(q["id"])
        chosen = answers.get(qid) if isinstance(answers, dict) else None
        if chosen is None and isinstance(answers, list):
            idx_pos = questions.index(q)
            chosen = answers[idx_pos] if idx_pos < len(answers) else None

        chosen_idx = _to_int(chosen)
        if chosen_idx is None and isinstance(chosen, str) and chosen.strip().upper() in LETTERS:
            chosen_idx = LETTERS.index(chosen.strip().upper())

        if chosen_idx is not None and chosen_idx == _to_int(q.get("correct_option_index")):
            correct_count += 1

    pct = round((correct_count / total) * 100) if total > 0 else 0
    passed = pct >= 80

    attempt_record = {
        "user_id": str(current_user["id"]),
        "module_id": module_id,
        "score": correct_count,
        "total_questions": total,
        "percentage": pct,
        "passed": passed,
    }
    try:
        supabase.table("quiz_attempts").insert(attempt_record).execute()
    except Exception:
        pass

    return {
        "module_id": module_id,
        "score": correct_count,
        "total_questions": total,
        "percentage": pct,
        "passed": passed,
        "certificate_eligible": passed,
    }