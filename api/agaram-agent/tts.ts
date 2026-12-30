import type { IncomingMessage, ServerResponse } from "node:http";
import { GoogleGenAI } from "@google/genai";

let cachedAudioAi: GoogleGenAI | null = null;
const getAudioAi = () => {
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
      },
    });
  }
  return cachedAudioAi;
};

const ALLOWED_TTS_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);

const readJsonBody = (req: IncomingMessage): Promise<any> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 100_000) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });

const sendJson = (res: ServerResponse, status: number, payload: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  try {
    const body = await readJsonBody(req);
    const rawText = typeof body?.text === "string" ? body.text.replace(/[*#_`]/g, "").trim() : "";
    const reqVoice = typeof body?.voice === "string" ? body.voice.trim() : "Kore";
    const voice = ALLOWED_TTS_VOICES.has(reqVoice) ? reqVoice : "Kore";

    if (!rawText) {
      return sendJson(res, 400, { error: "Text is required" });
    }
    if (!process.env.GEMINI_API_KEY) {
      return sendJson(res, 200, { fallback: true, error: "GEMINI_API_KEY missing" });
    }

    const spokenText = rawText.slice(0, 900);
    const interaction = await getAudioAi().interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: spokenText,
          annotations: [
            {
              type: "speech_metadata",
              style:
                "Warm, friendly, natural, crystal-clear Sri Lankan Tamil teacher AI mentor speaking conversationally",
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "ta-IN",
            voice,
          },
        ],
      },
      store: false,
    });

    const audioData = interaction?.output_audio?.data;
    if (!audioData) {
      return sendJson(res, 200, { fallback: true, error: "No audio returned" });
    }

    return sendJson(res, 200, {
      success: true,
      audioBase64: audioData,
      mimeType: interaction?.output_audio?.mime_type || "audio/wav",
      voice,
      modelUsed: "gemini-3.8-flash-lite-tts",
    });
  } catch (err: any) {
    return sendJson(res, 200, {
      fallback: true,
      error: err?.message || "TTS temporary error",
    });
  }
}
