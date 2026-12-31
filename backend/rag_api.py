import hashlib
import json
import os
import re
import shutil
import urllib.request
import traceback
from pathlib import Path
from typing import Any
from uuid import uuid4

import faiss
import fitz
import numpy as np
from docx import Document
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from pptx import Presentation
from pypdf import PdfReader


BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "rag_data"
UPLOAD_DIR = DATA_DIR / "uploads"
DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

load_env = BASE_DIR / ".env"
if load_env.exists():
    for raw_line in load_env.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
CHAT_MODEL = os.getenv("CHATBOT_MODEL", "llama-3.1-8b-instant")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
EMBEDDING_DIM = 384
AUTH_URL = os.getenv("AUTH_VERIFY_URL", "http://localhost:3000/api/auth/me")

llm_client = (
    OpenAI(api_key=GROQ_API_KEY, base_url="https://api.groq.com/openai/v1")
    if GROQ_API_KEY
    else None
)
embedding_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

app = FastAPI(title="ScholarHub RAG Assistant")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_user(request: Request) -> dict[str, Any]:
    cookie = request.headers.get("cookie", "")
    req = urllib.request.Request(AUTH_URL, headers={"Cookie": cookie})
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            data = json.load(response)
            user = data.get("user")
            if not user:
                raise HTTPException(status_code=401, detail="Authentication required.")
            return user
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Authentication required.") from exc


def user_dir(user_id: str) -> Path:
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "_", user_id)
    path = DATA_DIR / safe_id
    path.mkdir(parents=True, exist_ok=True)
    return path


def read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def write_json(path: Path, value: Any) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def embed_text(text: str) -> np.ndarray:
    if embedding_client:
        result = embedding_client.embeddings.create(model=EMBEDDING_MODEL, input=text)
        vector = np.asarray(result.data[0].embedding, dtype="float32")
        if vector.shape[0] != EMBEDDING_DIM:
            # Reduce or pad configurable OpenAI vectors to the local FAISS dimension.
            vector = np.resize(vector, EMBEDDING_DIM)
        return vector

    tokens = re.findall(r"[A-Za-z0-9]+", text.lower())
    vector = np.zeros(EMBEDDING_DIM, dtype="float32")
    for token in tokens:
        digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
        index = int.from_bytes(digest, "little") % EMBEDDING_DIM
        vector[index] += 1.0
    norm = np.linalg.norm(vector)
    return vector / norm if norm else vector


def embed_many(texts: list[str]) -> np.ndarray:
    if embedding_client:
        vectors = embedding_client.embeddings.create(model=EMBEDDING_MODEL, input=texts).data
        result = np.asarray([item.embedding for item in vectors], dtype="float32")
        if result.shape[1] != EMBEDDING_DIM:
            result = np.resize(result, (len(texts), EMBEDDING_DIM))
        return result
    return np.vstack([embed_text(text) for text in texts])


def load_index(path: Path) -> faiss.Index:
    if path.exists():
        return faiss.read_index(str(path))
    return faiss.IndexFlatIP(EMBEDDING_DIM)


def save_index(index: faiss.Index, path: Path) -> None:
    faiss.write_index(index, str(path))


def chunk_text(text: str, chunk_size: int = 900, overlap: int = 120) -> list[str]:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return []
    chunks = []
    start = 0
    while start < len(cleaned):
        end = min(start + chunk_size, len(cleaned))
        chunks.append(cleaned[start:end])
        if end == len(cleaned):
            break
        start = max(0, end - overlap)
    return chunks


def extract_document(path: Path, extension: str) -> list[dict[str, Any]]:
    pages = []
    if extension == ".pdf":
        try:
            with fitz.open(path) as document:
                for page_number, page in enumerate(document, start=1):
                    text = page.get_text("text").strip()
                    if text:
                        pages.append({"text": text, "page": page_number})
        except Exception:
            pages = []
            reader = PdfReader(str(path))
            for page_number, page in enumerate(reader.pages, start=1):
                text = (page.extract_text() or "").strip()
                if text:
                    pages.append({"text": text, "page": page_number})
    elif extension == ".docx":
        document = Document(path)
        text = "\n".join(paragraph.text for paragraph in document.paragraphs if paragraph.text.strip())
        for table in document.tables:
            text += "\n" + "\n".join(" | ".join(cell.text for cell in row.cells) for row in table.rows)
        if text.strip():
            pages.append({"text": text, "page": None})
    elif extension == ".pptx":
        presentation = Presentation(path)
        for slide_number, slide in enumerate(presentation.slides, start=1):
            parts = []
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    parts.append(shape.text.strip())
            if parts:
                pages.append({"text": "\n".join(parts), "page": slide_number})
    elif extension == ".txt":
        text = path.read_text(encoding="utf-8", errors="replace").strip()
        if text:
            pages.append({"text": text, "page": None})
    else:
        raise HTTPException(status_code=400, detail="Unsupported file format.")
    return pages


def process_document(path: Path, filename: str, user_id: str) -> tuple[int, list[dict[str, Any]]]:
    extension = path.suffix.lower()
    pages = extract_document(path, extension)
    chunks = []
    for page in pages:
        for chunk in chunk_text(page["text"]):
            chunks.append({
                "text": chunk,
                "filename": filename,
                "page": page["page"],
                "user_id": user_id,
            })
    if not chunks:
        raise HTTPException(status_code=400, detail="No readable text was found in this document.")

    root = user_dir(user_id)
    index_path = root / "vectors.faiss"
    index = load_index(index_path)
    vectors = embed_many([chunk["text"] for chunk in chunks])
    faiss.normalize_L2(vectors)
    index.add(vectors)
    save_index(index, index_path)

    metadata_path = root / "chunks.json"
    metadata = read_json(metadata_path, [])
    metadata.extend(chunks)
    write_json(metadata_path, metadata)
    return len(chunks), chunks


def retrieve(user_id: str, query: str, limit: int = 6) -> list[dict[str, Any]]:
    root = user_dir(user_id)
    index_path = root / "vectors.faiss"
    metadata_path = root / "chunks.json"
    if not index_path.exists():
        return []
    index = load_index(index_path)
    metadata = read_json(metadata_path, [])
    vector = embed_text(query).reshape(1, -1).astype("float32")
    faiss.normalize_L2(vector)
    count = min(limit, index.ntotal)
    if count == 0:
        return []
    scores, indices = index.search(vector, count)
    results = []
    for score, index_id in zip(scores[0], indices[0]):
        if index_id < 0 or index_id >= len(metadata):
            continue
        item = dict(metadata[index_id])
        item["score"] = float(score)
        results.append(item)
    return results


def create_completion(messages: list[dict[str, str]]) -> str:
    if not llm_client:
        return "The AI chat service is not configured. Add GROQ_API_KEY to backend/.env."
    response = llm_client.chat.completions.create(model=CHAT_MODEL, messages=messages)
    return response.choices[0].message.content or "I could not generate a response."


@app.get("/api/rag/health")
def health() -> dict[str, bool]:
    return {"configured": llm_client is not None, "embeddings": embedding_client is not None}


@app.get("/api/rag/documents")
def list_documents(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    root = user_dir(user["id"])
    documents = read_json(root / "documents.json", [])
    return {"documents": documents}


@app.post("/api/rag/documents")
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    user: dict[str, Any] = Depends(get_user),
) -> dict[str, Any]:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in {".pdf", ".docx", ".pptx", ".txt"}:
        raise HTTPException(status_code=400, detail="Upload PDF, DOCX, PPTX, or TXT files.")
    document_id = str(uuid4())
    destination = user_dir(user["id"]) / "uploads" / f"{document_id}{extension}"
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("wb") as target:
        shutil.copyfileobj(file.file, target)

    root = user_dir(user["id"])
    documents = read_json(root / "documents.json", [])
    record = {
        "id": document_id,
        "name": file.filename,
        "status": "processing",
        "pages": 0,
        "chunks": 0,
    }
    documents.append(record)
    write_json(root / "documents.json", documents)

    try:
        chunks, _ = process_document(destination, file.filename or destination.name, user["id"])
        record["status"] = "ready"
        record["chunks"] = chunks
        record["pages"] = len(extract_document(destination, extension))
    except Exception as exc:
        traceback.print_exc()
        record["status"] = "failed"
        record["error"] = str(exc)
        if destination.exists():
            destination.unlink()
    write_json(root / "documents.json", documents)
    if record["status"] == "failed":
        raise HTTPException(status_code=422, detail=record["error"])
    return {"document": record}


@app.delete("/api/rag/documents/{document_id}")
def delete_document(document_id: str, user: dict[str, Any] = Depends(get_user)) -> dict[str, bool]:
    root = user_dir(user["id"])
    documents = read_json(root / "documents.json", [])
    target = next((item for item in documents if item["id"] == document_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Rebuild the per-user index and metadata so deleted document chunks cannot be retrieved.
    metadata = read_json(root / "chunks.json", [])
    remaining = [item for item in metadata if item.get("filename") != target["name"]]
    index = faiss.IndexFlatIP(EMBEDDING_DIM)
    if remaining:
        vectors = embed_many([item["text"] for item in remaining])
        faiss.normalize_L2(vectors)
        index.add(vectors)
    save_index(index, root / "vectors.faiss")
    write_json(root / "chunks.json", remaining)
    write_json(root / "documents.json", [item for item in documents if item["id"] != document_id])
    for path in (root / "uploads").glob(f"{document_id}.*"):
        path.unlink(missing_ok=True)
    return {"deleted": True}


@app.get("/api/rag/conversations")
def list_conversations(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    conversations = read_json(user_dir(user["id"]) / "conversations.json", [])
    return {"conversations": conversations}


@app.post("/api/rag/conversations")
def create_conversation(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    root = user_dir(user["id"])
    conversations = read_json(root / "conversations.json", [])
    conversation = {
        "id": str(uuid4()),
        "title": "New conversation",
        "messages": [],
        "updated_at": "now",
    }
    conversations.insert(0, conversation)
    write_json(root / "conversations.json", conversations)
    return {"conversation": conversation}


@app.patch("/api/rag/conversations/{conversation_id}")
def rename_conversation(
    conversation_id: str,
    payload: dict[str, str],
    user: dict[str, Any] = Depends(get_user),
) -> dict[str, Any]:
    root = user_dir(user["id"])
    conversations = read_json(root / "conversations.json", [])
    conversation = next((item for item in conversations if item["id"] == conversation_id), None)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    conversation["title"] = payload.get("title", "Untitled").strip()[:80] or "Untitled"
    write_json(root / "conversations.json", conversations)
    return {"conversation": conversation}


@app.delete("/api/rag/conversations/{conversation_id}")
def delete_conversation(conversation_id: str, user: dict[str, Any] = Depends(get_user)) -> dict[str, bool]:
    root = user_dir(user["id"])
    conversations = read_json(root / "conversations.json", [])
    updated = [item for item in conversations if item["id"] != conversation_id]
    if len(updated) == len(conversations):
        raise HTTPException(status_code=404, detail="Conversation not found.")
    write_json(root / "conversations.json", updated)
    return {"deleted": True}


@app.post("/api/rag/chat")
def chat(payload: dict[str, Any], user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    message = str(payload.get("message", "")).strip()
    conversation_id = str(payload.get("conversation_id", "")).strip()
    mode = str(payload.get("mode", "Quick Answer")).strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message is required.")

    root = user_dir(user["id"])
    conversations = read_json(root / "conversations.json", [])
    conversation = next((item for item in conversations if item["id"] == conversation_id), None)
    if not conversation:
        conversation = {
            "id": conversation_id or str(uuid4()),
            "title": message[:60],
            "messages": [],
            "updated_at": "now",
        }
        conversations.insert(0, conversation)

    retrieved = retrieve(user["id"], message)
    context = "\n\n".join(
        f"[Source: {item['filename']}"
        f"{', page ' + str(item['page']) if item.get('page') else ''}]\n{item['text']}"
        for item in retrieved
    )
    history = conversation["messages"][-10:]
    mode_instructions = {
        "Quick Answer": "Answer briefly and directly.",
        "Deep Learning": "Explain deeply, step by step, with examples.",
        "Exam Preparation": "Structure the answer for university exams with headings and key points.",
        "Summarizer": "Summarize the uploaded material clearly.",
        "Quiz Mode": "Create MCQs and a short answer key.",
    }.get(mode, "Answer briefly and directly.")
    system = (
        "You are ScholarHub AI, a personal academic tutor. Use only the uploaded document "
        "context below. Never invent citations or claim a source says something unsupported. "
        "If the context is insufficient, say clearly that the answer is unavailable in the "
        f"uploaded materials. {mode_instructions}\n\nCONTEXT:\n{context or '[No uploaded documents matched.]'}"
    )
    llm_messages = [{"role": "system", "content": system}]
    llm_messages.extend(
        {"role": item["role"], "content": item["content"]}
        for item in history
        if item.get("role") in ("user", "assistant")
    )
    llm_messages.append({"role": "user", "content": message})

    reply = create_completion(llm_messages)
    sources = []
    seen = set()
    for item in retrieved:
        key = (item["filename"], item.get("page"))
        if key not in seen:
            seen.add(key)
            sources.append({"name": item["filename"], "page": item.get("page"), "score": item["score"]})

    conversation["messages"].append({"role": "user", "content": message})
    conversation["messages"].append({"role": "assistant", "content": reply, "sources": sources})
    conversation["updated_at"] = "now"
    write_json(root / "conversations.json", conversations)
    return {"reply": reply, "sources": sources, "conversation_id": conversation["id"]}


@app.post("/api/chat")
def general_chat(payload: dict[str, Any], user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    message = str(payload.get("message", "")).strip()
    history = payload.get("history", [])
    if not message:
        raise HTTPException(status_code=400, detail="Message is required.")

    messages = [
        {
            "role": "system",
            "content": (
                "You are ScholarHub Assistant, a friendly and accurate academic AI. "
                "Answer clearly and concisely. Do not claim that a general answer came "
                "from uploaded documents."
            ),
        }
    ]
    if isinstance(history, list):
        messages.extend(
            {"role": item["role"], "content": item["content"]}
            for item in history[-10:]
            if isinstance(item, dict)
            and item.get("role") in ("user", "assistant")
            and isinstance(item.get("content"), str)
        )
    messages.append({"role": "user", "content": message})
    return {
        "reply": create_completion(messages),
        "sources": [],
        "conversation_id": str(payload.get("conversation_id", "")).strip(),
    }

