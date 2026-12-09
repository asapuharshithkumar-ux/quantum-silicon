import math
import os
import json
from dotenv import load_dotenv
from pydantic import BaseModel
from google import genai
from google.genai import types
from app.db import supabase

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

class DoubtAnswerSchema(BaseModel):
    answer: str
    cited_pages: list[int]
    found_in_notes: bool

def normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(x * x for x in vec))
    return [x / norm for x in vec] if norm > 0 else vec

def embed_query(question: str) -> list[float]:
    result = client.models.embed_content(
        model="gemini-embedding-001",
        contents=question,
        config=types.EmbedContentConfig(output_dimensionality=768),
    )
    return normalize(result.embeddings[0].values)

def answer_doubt(module_id: str, question: str) -> dict:
    query_vector = embed_query(question)

    rpc_res = supabase.rpc(
        "match_pdf_chunks",
        {
            "query_embedding": query_vector,
            "target_module_id": module_id,
            "match_count": 5,
        },
    ).execute()

    chunks = rpc_res.data or []
    if not chunks:
        return {
            "answer": "No notes have been indexed for this module yet. Tap 'Still have a doubt? Ask the HOD' to send your question directly to the HOD.",
            "cited_pages": [],
            "found_in_notes": False,
        }

    context_blocks = [
        f"[Page {c['page_number']}]: {c['content']}" for c in chunks
    ]
    context_text = "\n\n".join(context_blocks)

    prompt = (
        "You are an academic teaching assistant for Quantum Technology at Narayana Engineering College.\n"
        "Answer the student's question using ONLY the provided module note excerpts below.\n"
        "Rules:\n"
        "1. Write a clear, direct explanation and cite the exact page number(s) inline like (Page 2).\n"
        "2. Do not use outside knowledge. If the excerpts do not contain the answer, set found_in_notes to false and state that the module notes do not cover this topic and they can tap 'Still have a doubt? Ask the HOD'.\n\n"
        f"Module Notes Excerpts:\n{context_text}\n\n"
        f"Student Question: {question}"
    )

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=DoubtAnswerSchema,
            temperature=0.2,
        ),
    )

    parsed = json.loads(response.text)
    return {
        "answer": parsed.get("answer", "").strip()
        or "Unable to generate an answer from the notes. Please ask the HOD.",
        "cited_pages": sorted(list(set(parsed.get("cited_pages", [])))),
        "found_in_notes": bool(parsed.get("found_in_notes", True)),
    }