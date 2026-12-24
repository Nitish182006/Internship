import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from openai import OpenAI


def load_env_file():
    env_path = Path(__file__).with_name(".env")
    if not env_path.exists():
        return

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


load_env_file()

API_KEY = os.getenv("GROQ_API_KEY", "")
MODEL = os.getenv("CHATBOT_MODEL", "llama-3.1-8b-instant")
PORT = int(os.getenv("CHATBOT_PORT", "8000"))

client = OpenAI(
    api_key=API_KEY,
    base_url="https://api.groq.com/openai/v1",
) if API_KEY else None


class ChatbotHandler(BaseHTTPRequestHandler):
    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        origin = self.headers.get("Origin", "")
        if origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
            self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_json(204, {})

    def do_GET(self):
        if self.path == "/api/health":
            self.send_json(200, {
                "status": "running",
                "configured": client is not None,
            })
            return
        self.send_json(404, {"error": "Not found."})

    def do_POST(self):
        if self.path != "/api/chat":
            self.send_json(404, {"error": "Not found."})
            return

        if client is None:
            self.send_json(503, {
                "error": "Chatbot is not configured. Add GROQ_API_KEY to backend/.env."
            })
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(content_length) or "{}")
            message = str(payload.get("message", "")).strip()
            history = payload.get("history", [])

            if not message:
                self.send_json(400, {"error": "Message is required."})
                return

            conversation = [{
                "role": "system",
                "content": (
                    "You are ScholarHub Assistant, a friendly AI for a student directory "
                    "website. Give clear, concise, and helpful answers."
                ),
            }]

            if isinstance(history, list):
                for item in history[-10:]:
                    if not isinstance(item, dict):
                        continue
                    role = item.get("role")
                    content = item.get("content")
                    if role in ("user", "assistant") and isinstance(content, str):
                        conversation.append({"role": role, "content": content})

            conversation.append({"role": "user", "content": message})

            response = client.chat.completions.create(
                model=MODEL,
                messages=conversation,
            )
            reply = response.choices[0].message.content
            self.send_json(200, {"reply": reply})
        except json.JSONDecodeError:
            self.send_json(400, {"error": "Invalid JSON request."})
        except Exception as error:
            self.send_json(502, {"error": f"Chat service error: {error}"})

    def log_message(self, format, *args):
        print(f"[chatbot] {format % args}")


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), ChatbotHandler)
    print(f"Chatbot API running on http://localhost:{PORT}")
    server.serve_forever()
