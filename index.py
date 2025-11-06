"""
AI Chatbot with Google Gemini API
Get your API key from: https://aistudio.google.com/app/apikey
"""

from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import google.generativeai as genai
import os
import requests

from dotenv import load_dotenv

load_dotenv()  # Load variables from .env

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# ===============================
# Flask app setup
# ===============================
app = Flask(__name__)
CORS(app)

# ===============================
# CONFIGURATION – API Key + Model
# ===============================

MODEL_NAME = "gemini-2.0-flash"       # Stable model for text generation

# Configure Gemini SDK
try:
    genai.configure(api_key=GEMINI_API_KEY)
    model = genai.GenerativeModel(MODEL_NAME)
    print("✅ Gemini API initialized successfully!")
    print(f"📊 Using model: {MODEL_NAME}")
except Exception as e:
    print(f"❌ Failed to initialize Gemini API: {e}")
    model = None

# Optional memory for future expansion
chat_sessions = {}

# ===============================
# ROUTES
# ===============================
@app.route("/")
def home():
    """Serve the chat UI"""
    return render_template("index.html")

@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "online",
        "model": MODEL_NAME,
        "api_key_loaded": bool(GEMINI_API_KEY)
    })

@app.route("/chat", methods=["POST"])
def chat():
    """Chat endpoint (no history)"""
    try:
        if model is None:
            return jsonify({"success": False, "error": "Model not initialized"}), 500

        data = request.get_json()
        user_message = data.get("message", "").strip()
        if not user_message:
            return jsonify({"success": False, "error": "Empty message"}), 400

        print(f"📨 User: {user_message}")

        bot_response = get_gemini_response(user_message)

        print(f"🤖 Bot: {bot_response[:200]} ...")
        print("-" * 60)

        return jsonify({"success": True, "response": bot_response})

    except Exception as e:
        print(f"❌ Error in /chat endpoint: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


# Joke fetching for demonstration

def get_gemini_response(user_message: str) -> str:
    if "joke" in user_message.lower():
        try:
            r = requests.get("https://official-joke-api.appspot.com/random_joke")
            if r.status_code == 200:
                data = r.json()
                return f"{data['setup']} {data['punchline']}"
            else:
                return "⚠️ Couldn't fetch a joke right now."
        except:
            return "⚠️ Something went wrong fetching a joke."
    else:
        response = model.generate_content(user_message)
        return response.text.strip() if response and hasattr(response, "text") and response.text else "⚠️ Sorry, I couldn’t generate a response."




@app.route("/reset", methods=["POST"])
def reset():
    """Reset chat session (future use)."""
    data = request.get_json()
    session_id = data.get("session_id", "default")
    if session_id in chat_sessions:
        del chat_sessions[session_id]
    return jsonify({"success": True, "message": "Conversation history reset."})

# ===============================
# MAIN ENTRY POINT
# ===============================
if __name__ == "__main__":
    print("\n" + "="*60)
    print("🤖 AI CHATBOT WITH GOOGLE GEMINI API")
    if not GEMINI_API_KEY or GEMINI_API_KEY == "":
        print("⚠️ WARNING: API key not configured.")
    else:
        print("✅ API key detected.")
    print(f"🌐 Running at http://localhost:5000 using model: {MODEL_NAME}")
    print("="*60)
    app.run(host="0.0.0.0", port=5000)
