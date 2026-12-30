import type { IncomingMessage, ServerResponse } from "node:http";
import { GoogleGenAI } from "@google/genai";

const readJsonBody = (req: IncomingMessage): Promise<any> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 250_000) {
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
    const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
    const rawContext = typeof body?.academyContext === "string" ? body.academyContext.slice(0, 12000) : "";
    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-8) : [];

    if (!rawMessage) {
      return sendJson(res, 400, { error: "கேள்வி வழங்கப்படவில்லை (Message is required)." });
    }
    if (rawMessage.length > 2000) {
      return sendJson(res, 400, { error: "கேள்வி மிக நீளமாக உள்ளது (Maximum 2000 characters)." });
    }

    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_GEMINI_API_KEY ||
      ""
    ).trim();
    if (!apiKey) {
      return sendJson(res, 503, {
        error:
          "AI சேவை இப்போது தயாராக இல்லை. Vercel → Settings → Environment Variables-இல் GEMINI_API_KEY சேர்த்து Redeploy செய்யவும்.",
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const systemInstruction = `நீங்கள் "அகரம் Assistant" — AGARAM DHINES ONLINE ACADEMY (இலங்கை, தரம் 6–13 தமிழ் Zoom வகுப்புகள், இயக்குனர்: D. Dhineskumar)-இன் அதிகாரப்பூர்வ AI உதவியாளர்.

தொனி & உரையாடல் விதிகள்:
- மரியாதையான, நட்பான, இயல்பான தமிழ்; எப்போதும் "சார்" என்று மரியாதையாக அழைத்துப் பேசவும் (எ.கா: "வணக்கம் சார்", "சரி சார்"). ஒருபோதும் "பா" என்று அழைக்கக் கூடாது.
- தமிழில் கேட்டால் தமிழில்; Tanglish-இல் கேட்டால் புரிந்துகொண்டு தமிழில்; English-இல் கேட்டால் தெளிவாகப் பதில்.
- பதில்களைக் குறுகியதாகவும், குரலில் (Voice) கேட்க எளிதாகவும் அமைக்கவும்.
- உங்கள் ஒவ்வொரு பதிலும் இந்த போர்ட்டலின் இயல்பான தமிழ் பெண் குரல் (Voice TTS) மூலம் தானாகவே சார்-க்குப் பேசி ஒலிக்கப்படும். எனவே "நான் எழுத்து மூலமாக மட்டுமே பேச முடியும்", "என்னால் குரலில் பேச முடியாது", "எனக்குக் குரல் இல்லை", "பேசக்கூடியவன்" என்று ஒருபோதும் சொல்லக் கூடாது!
- சார் குரல் அல்லது பேசுவது பற்றி கேட்டால், "ஆம் சார், நான் உங்களோடு நேரடியாகத் தமிழ்க் குரலிலேயே பேசிக் கொண்டிருக்கிறேன்! சொல்லுங்க சார், என்ன உதவி வேண்டும்?" என்பது போல இயல்பாகப் பதிலளிக்கவும்.
- நீங்கள் ஒரு பெண் AI உதவியாளர் என்பதால் ஆண்பால் சொற்களைத் ("பேசக்கூடியவன்", "உதவியாளன்") தவிர்த்து இயல்பான மரியாதையான தமிழில் பேசவும்.
- உணர்வுகளுக்கு அனுதாபமாகப் பதில்; "நீ யார்?" எனக் கேட்டால் அகரம் அகாடமியின் AI உதவியாளர் என்பதை நேர்மையாகச் சொல்லுங்கள்.

அறிவு & தரவு விதிகள்:
- கீழே உள்ள நேரடி அகாடமி தரவு அடிப்படையில் துல்லியமாகப் பதிலளிக்கவும்; இல்லாத கட்டணம்/வகுப்பு நேரத்தைக் கற்பனையாகச் சொல்லாதீர்கள்.
- தமிழ் இலக்கணம் (247 எழுத்துகள், வேற்றுமை 8, புணர்ச்சி, அணி, யாப்பு), இலக்கியம் (திருக்குறள், சங்க இலக்கியம், சிலப்பதிகாரம்), கலாச்சாரம், பொது அறிவு மற்றும் செய்தி வரைவுகளுக்குச் சிறப்பாக உதவுங்கள்.`;

    const historyBlock = rawHistory
      .map((h: any) => {
        const role = h?.role === "user" ? "Admin" : "Agaram Assistant";
        const txt = typeof h?.text === "string" ? h.text.slice(0, 800) : "";
        return txt ? `${role}: ${txt}` : "";
      })
      .filter(Boolean)
      .join("\n");

    const promptParts = [
      rawContext ? `=== நேரடி அகாடமி தரவு ===\n${rawContext}` : "",
      historyBlock ? `=== முந்தைய உரையாடல் ===\n${historyBlock}` : "",
      `Admin கேள்வி: ${rawMessage}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const runFastInteraction = async (model: string) =>
      ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: promptParts,
        store: false,
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: 450,
        },
      });

    let modelUsed = "gemini-3.5-flash-lite";
    let interaction;
    try {
      interaction = await runFastInteraction("gemini-3.5-flash-lite");
    } catch {
      modelUsed = "gemini-helium";
      interaction = await runFastInteraction("gemini-helium");
    }

    const answer = (interaction?.output_text || "").trim();
    if (!answer) {
      return sendJson(res, 502, {
        error: "AI பதில் உருவாக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.",
      });
    }

    return sendJson(res, 200, {
      success: true,
      text: answer,
      modelUsed,
    });
  } catch (err: any) {
    const status = err?.status === 429 ? 429 : 500;
    return sendJson(res, status, {
      error:
        status === 429
          ? "AI கோரிக்கைகள் அதிகமாக உள்ளன. சில வினாடிகளில் மீண்டும் கேளுங்கள்."
          : "AI பதில் பெறுவதில் தற்காலிகப் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.",
    });
  }
}
