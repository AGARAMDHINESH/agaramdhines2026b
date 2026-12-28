import { GoogleGenAI } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

/**
 * Server-side only helper. Must NEVER be called from browser code so GEMINI_API_KEY
 * stays strictly inside server environment variables.
 */
export const getGeminiAI = () => {
  if (typeof window !== "undefined") {
    throw new Error("Gemini API must be called through a backend server route, not directly from the browser.");
  }
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
};
