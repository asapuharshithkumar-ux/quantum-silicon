import math
import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from pypdf import PdfReader
from google import genai
from google.genai import types
from app.db import supabase

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

def normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(x * x for x in vec))
    return [x / norm for x in vec] if norm > 0 else vec

def split_text(text: str, chunk_size: int = 800, overlap: int = 150) -> list[str]:
    cleaned = " ".join(text.split())
    if not cleaned:
        return []
    chunks = []
    start = 0
    while start < len(cleaned):
        end = start + chunk_size
        chunks.append(cleaned[start:end])
        start += chunk_size - overlap
    return chunks

def get_embedding(text: str) -> list[float]:
    result = client.models.embed_content(
        model="gemini-embedding-001",
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=768),
    )
    return normalize(result.embeddings[0].values)

def ingest_pdf(pdf_path: str, module_order: int = 1):
    file_path = Path(pdf_path)
    if not file_path.exists():
        raise FileNotFoundError(f"File not found: {pdf_path}")

    module_res = (
        supabase.table("modules")
        .select("id, title")
        .eq("order_index", module_order)
        .single()
        .execute()
    )
    if not module_res.data:
        raise ValueError(f"Module with order_index={module_order} not found")

    module_id = module_res.data["id"]
    storage_path = f"module_{module_order}/{file_path.name}"

    with open(file_path, "rb") as f:
        supabase.storage.from_("module-pdfs").upload(
            path=storage_path,
            file=f,
            file_options={"content-type": "application/pdf", "upsert": "true"},
        )

    supabase.table("materials").delete().eq("module_id", module_id).eq(
        "storage_path", storage_path
    ).execute()

    material_res = (
        supabase.table("materials")
        .insert(
            {
                "module_id": module_id,
                "title": file_path.stem.replace("_", " ").title(),
                "storage_path": storage_path,
            }
        )
        .execute()
    )
    material_id = material_res.data[0]["id"]

    reader = PdfReader(str(file_path))
    rows = []
    chunk_counter = 0

    for page_idx, page in enumerate(reader.pages, start=1):
        page_text = page.extract_text() or ""
        for chunk in split_text(page_text):
            embedding = get_embedding(chunk)
            rows.append(
                {
                    "module_id": module_id,
                    "material_id": material_id,
                    "page_number": page_idx,
                    "chunk_index": chunk_counter,
                    "content": chunk,
                    "embedding": embedding,
                }
            )
            chunk_counter += 1

    if rows:
        supabase.table("pdf_chunks").insert(rows).execute()

    print(f"Ingested {len(rows)} chunks from {file_path.name} into {module_res.data['title']}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m app.rag.ingest <path_to_pdf> [module_order]")
        sys.exit(1)
    order = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    ingest_pdf(sys.argv[1], order)