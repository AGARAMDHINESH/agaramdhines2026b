import React from "react";
import { BookOpen, CheckCircle2, AlertTriangle } from "lucide-react";

export default function DocsTab() {
  const steps = [
    {
      title: "1. உங்கள் WhatsApp Business எண்ணை அப்படியே வைத்திருக்கவும்",
      body: "HTGWA Coexistence மூலம் உங்கள் எண் WhatsApp Business app-இலேயே பாதுகாப்பாகத் தொடரும். எந்த Delete அல்லது Migrate வேலையும் செய்யத் தேவையில்லை.",
    },
    {
      title: "2. HTGWA Dashboard-இல் API Key எடுக்கவும்",
      body: "metawa.htgbiz.com கணக்கில் உள்நுழைந்து API settings பகுதியில் உள்ள உங்கள் API Key-ஐ நகலெடுக்கவும். இதனை யாரிடமும் பகிர வேண்டாம்.",
    },
    {
      title: "3. Vercel Environment Variables-இல் சேர்க்கவும்",
      body: "Vercel → app-agaramdhines-lk → Settings → Environment Variables-இல் HTGWA_API_KEY, HTGWA_API_BASE_URL (https://metawa.htgbiz.com), மற்றும் HTGWA_FLOW_SECRET (நீங்கள் உருவாக்கும் ரகசியச் சொல்) சேர்த்து Redeploy செய்யவும்.",
    },
    {
      title: "4. HTGWA Visual Automation Flow இணைக்கவும்",
      body: "HTGWA Flow-இல் Call API node சேர்த்து, 'HTGWA API & Inbox' tab-இல் உள்ள /api/htgwa/incoming URL-ஐ ஒட்டவும். YOUR_HTGWA_FLOW_SECRET இடத்தில் உங்கள் ரகசியச் சொல்லை மாற்றவும். பதில் JSON-இல் வரும் reply மாறியைப் பெற்றோருக்கு அனுப்பவும்.",
    },
    {
      title: "5. சோதனை செய்து உறுதிப்படுத்தவும்",
      body: "'HTGWA API & Inbox' tab-இல் 1 எண்ணிற்கு சோதனைச் செய்தி அனுப்பலாம், மற்றும் பெற்றோரிடம் இருந்து வரும் செய்திகளை Incoming Inbox-இல் உடனே பார்க்கலாம்.",
    },
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-2.5">
        <BookOpen className="h-5 w-5 text-emerald-600" />
        <h3 className="text-base font-bold text-slate-900">
          HTGWA Cloud WhatsApp API இணைப்பு வழிகாட்டி
        </h3>
      </div>

      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.title}
            className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <h4 className="text-sm font-bold text-slate-900">{s.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <span>
          <strong>குறிப்பு &amp; கட்டண எச்சரிக்கை:</strong> 24 மணி நேரத்திற்குள் பெற்றோர் செய்தி
          அனுப்பியிருந்தால் சாதாரண <strong>Text</strong> செய்தி அனுப்பலாம். அதற்கு வெளியே கட்டண /
          வகுப்பு நினைவூட்டல் போன்ற <strong>Template</strong> செய்திகளை அனுப்பும்போது Meta கட்டணம்
          வசூலிக்கப்படலாம். Bulk செய்திகளை உறுதிப்படுத்தாமல் அனுப்ப வேண்டாம்.
        </span>
      </div>
    </div>
  );
}
