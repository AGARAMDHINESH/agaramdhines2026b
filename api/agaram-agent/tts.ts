import type { IncomingMessage, ServerResponse } from "node:http";
import { GoogleGenAI } from "@google/genai";

const resolveGeminiApiKey = () =>
  (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GEMINI_API_KEY ||
    ""
  ).trim();

let cachedAudioAi: GoogleGenAI | null = null;
const getAudioAi = (apiKey: string) => {
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey,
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

const resolveAzureSpeechConfig = () => ({
  key: (process.env.AZURE_SPEECH_KEY || "").trim(),
  region: (process.env.AZURE_SPEECH_REGION || "").trim(),
});

const escapeXml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

async function synthesizeWithAzure(
  text: string,
  key: string,
  region: string
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const safeRegion = region.replace(/[^a-z0-9-]/gi, "");
  if (!safeRegion) return null;

  const ssml = `<speak version="1.0" xml:lang="ta-IN"><voice name="ta-IN-PallaviNeural"><prosody rate="0%" pitch="0%">${escapeXml(
    text
  )}</prosody></voice></speak>`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const resp = await fetch(
      `https://${safeRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
          "User-Agent": "AgaramDhinesAcademy",
        },
        body: ssml,
        signal: controller.signal,
      }
    );
    if (!resp.ok) {
      return null;
    }
    const arrayBuf = await resp.arrayBuffer();
    if (!arrayBuf.byteLength) return null;
    return {
      audioBase64: Buffer.from(arrayBuf).toString("base64"),
      mimeType: "audio/mpeg",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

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

    const spokenText = rawText.slice(0, 900);

    // 1. Primary (Free 500,000 chars/month forever): Official Azure ta-IN-PallaviNeural female voice
    const azure = resolveAzureSpeechConfig();
    if (azure.key && azure.region) {
      const azureAudio = await synthesizeWithAzure(spokenText, azure.key, azure.region);
      if (azureAudio) {
        return sendJson(res, 200, {
          success: true,
          audioBase64: azureAudio.audioBase64,
          mimeType: azureAudio.mimeType,
          voice: "ta-IN-PallaviNeural",
          modelUsed: "azure-speech-f0",
        });
      }
    }

    // 2. Fallback: Gemini 3.8 Flash-Lite TTS (Kore)
    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      return sendJson(res, 200, { fallback: true, error: "No TTS API key configured" });
    }

    const interaction = await Promise.race([
      getAudioAi(apiKey).interactions.create({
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
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("TTS_TIMEOUT")), 7500)
      ),
    ]);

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
    const msg = String(err?.message || err || "");
    const isQuota = err?.status === 429 || /429|rate limit|quota/i.test(msg);
    return sendJson(res, 200, {
      fallback: true,
      rateLimited: isQuota,
      error: msg || "TTS temporary error",
    });
  }
}
