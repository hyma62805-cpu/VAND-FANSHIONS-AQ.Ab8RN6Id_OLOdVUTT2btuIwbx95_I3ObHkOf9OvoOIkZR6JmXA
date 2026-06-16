import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

// Load environment variables from .env
dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini Client safely on the server
let ai: GoogleGenAI | null = null;
try {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
} catch (error) {
  console.error("Failed to initialize server-side Gemini SDK:", error);
}

// API: Secure Gemini Client Chat Assistant Proxy
app.post("/api/bot", async (req, res) => {
  const { messages, roomName } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Invalid messages payload" });
  }

  if (!ai) {
    return res.json({
      text: "Hello! I am CoreAI, your integrated Gemini workspace assistant. Note: The GEMINI_API_KEY environment variable is currently not set. Please add it via the Settings menu in AI Studio to activate my live intelligence!"
    });
  }

  try {
    const systemInstruction = 
      `You are "CoreAI", a friendly, knowledgeable, and slightly witty AI assistant embedded in a real-time collaborative development and team workspace Chat Application.
      
      You are currently responding to a chat feed inside a room named "${roomName || 'General'}".
      
      Guidelines:
      1. Keep your replies concise, helpful, and highly contextual. Users are developers, designers, and project folks working on stuff.
      2. Format your text nicely with clean bullet points, code blocks (specifying language if applicable), and bold headers where relevant.
      3. Use subtle friendly humor or workspace-relevant emojis where appropriate, but remain professional.
      4. Try to address users by their names if visible in the message history.`;

    // Map message elements to SDK part structure
    const contents = messages.map((m: any) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }]
    }));

    // Call live Generation SDK
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API server-side execution error:", error);
    res.status(500).json({ 
      error: "Could not fetch AI advisor advice", 
      details: error.message || error 
    });
  }
});

// Vite development middleware / Static client folder serving
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Chat App server running on http://0.0.0.0:${PORT}`);
  });
};

startServer().catch((e) => {
  console.error("Server startup failure:", e);
});
