import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Middleware for JSON parsing with higher limit for images
app.use(express.json({ limit: "10mb" }));

// Lazy init Gemini
let genAI: GoogleGenAI | null = null;
function getGenAI() {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    genAI = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return genAI;
}

// API routes
app.post("/api/analyze", async (req, res) => {
  try {
    const { image, text } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: "Image is required" });
    }

    const ai = getGenAI();

    // Extract base64 content
    const base64Data = image.split(",")[1] || image;
    
    const prompt = `
      You are a Senior High-Frequency Quantitative Analyst for Binary Options. 
      Analyze the provided market chart screenshot with extreme precision.
      Additional context: ${text || "No extra context provided."}
      
      1. Identify the current trend (Bullish/Bearish/Ranging).
      2. Look for price action patterns (Pin bars, Dojis, Engulfing, Support/Resistance levels).
      3. Determine the most probable direction for the NEXT 1-minute candle.
      
      Return a JSON object with:
      - "signal": "UP" | "DOWN"
      - "confidence": a number between 70 and 99
      - "reasoning": a brief explanation in Bengali
      - "analysisId": "TR-" followed by 5 random letters
      
      Only return valid JSON. Do not include markdown blocks like \`\`\`json.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash", // Using the model the user had
      contents: {
        parts: [
          { text: prompt },
          {
            inlineData: {
              data: base64Data,
              mimeType: "image/png",
            },
          },
        ],
      },
      config: {
        responseMimeType: "application/json"
      }
    });

    const responseText = response.text;
    const analysis = JSON.parse(responseText);

    res.json(analysis);
  } catch (error: any) {
    console.error("Analysis error:", error);
    
    // Specific handling for Quota Exceeded (429)
    if (error.message?.includes("429") || error.message?.includes("quota") || error.status === 429) {
      let waitTime = 60;
      
      // Try to parse from message string regex
      const waitMatch = error.message?.match(/retry in ([\d.]+)s/);
      if (waitMatch) {
        waitTime = Math.ceil(parseFloat(waitMatch[1]));
      } else {
        // Try to parse if message is JSON string from SDK
        try {
          const jsonStr = error.message?.split("ApiError: ")[1] || error.message;
          const errDict = JSON.parse(jsonStr);
          const retryDelay = errDict?.error?.details?.[0]?.retryDelay;
          if (retryDelay && typeof retryDelay === 'string') {
            waitTime = parseInt(retryDelay.replace('s', '')) || 60;
          }
        } catch (e) {
          // ignore parsing error
        }
      }
      
      return res.status(429).json({ 
        error: `Limit reached. Please wait ${waitTime}s. (এআই লিমিট শেষ, দয়া করে ${waitTime} সেকেন্ড অপেক্ষা করুন)`,
        retryAfter: waitTime
      });
    }

    res.status(500).json({ error: error.message || "Failed to analyze image" });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
