import React, { useMemo, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Upload,
  Download,
  Search,
  Database,
  CheckCircle2,
} from "lucide-react";
import { getStudents } from "../../lib/db";
import { WaContact, normalizePhoneE164 } from "../../types/whatsappAutomation";

interface ContactsTabProps {
  contacts: WaContact[];
  onAddContact: (c: WaContact) => void;
  onBulkAddContacts: (items: WaContact[]) => void;
  onDeleteContact: (id: string) => void;
}

export default function ContactsTab({
  contacts,
  onAddContact,
  onBulkAddContacts,
  onDeleteContact,
}: ContactsTabProps) {
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("ALL");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tagsInput, setTagsInput] = useState("STUDENTS");
  const [notice, setNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    contacts.forEach((c) => c.tags.forEach((t) => set.add(t)));
    return ["ALL", ...Array.from(set).sort()];
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      const matchTag = selectedTag === "ALL" || c.tags.includes(selectedTag);
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.grade || "").toLowerCase().includes(q);
      return matchTag && matchSearch;
    });
  }, [contacts, search, selectedTag]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const normPhone = normalizePhoneE164(phone);
    if (!name.trim() || normPhone.replace(/[^\d]/g, "").length < 7) {
      setNotice("பெயர் மற்றும் சரியான WhatsApp எண்ணை உள்ளிடவும்.");
      return;
    }
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean);
    onAddContact({
      id: `cnt_${Date.now()}`,
      name: name.trim(),
      phone: normPhone,
      tags: tags.length ? tags : ["GENERAL"],
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    });
    setName("");
    setPhone("");
    setNotice("புதிய தொடர்பு சேர்க்கப்பட்டது!");
  };

  const handleSyncFromStudents = async () => {
    setSyncing(true);
    setNotice(null);
    try {
      const students = await getStudents();
      const existingPhones = new Set(contacts.map((c) => c.phone.replace(/[^\d]/g, "")));
      const newItems: WaContact[] = [];

      for (const s of students || []) {
        const rawPhone = s.whatsapp || s.phone || s.mobile || s.parentPhone || "";
        const norm = normalizePhoneE164(rawPhone);
        const key = norm.replace(/[^\d]/g, "");
        if (!key || key.length < 9 || existingPhones.has(key)) continue;
        existingPhones.add(key);
        const gradeLabel = s.grade ? String(s.grade).toUpperCase().replace(/\s+/g, "_") : "STUDENTS";
        newItems.push({
          id: `cnt_stu_${s.id || Date.now()}_${newItems.length}`,
          name: String(s.name || s.fullName || "மாணவர்"),
          phone: norm,
          email: s.email || undefined,
          grade: s.grade || undefined,
          tags: ["STUDENTS", gradeLabel],
          status: "ACTIVE",
          createdAt: new Date().toISOString(),
        });
      }

      if (newItems.length > 0) {
        onBulkAddContacts(newItems);
        setNotice(`${newItems.length} புதிய மாணவர் WhatsApp எண்கள் தரவுத்தளத்திலிருந்து சேர்க்கப்பட்டன!`);
      } else {
        setNotice("புதிய மாணவர் எண்கள் எதுவும் இல்லை — அனைத்தும் ஏற்கனவே இணைக்கப்பட்டுள்ளன.");
      }
    } catch {
      setNotice("மாணவர் தரவுத்தளத்தைப் படிப்பதில் பிழை ஏற்பட்டது.");
    } finally {
      setSyncing(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const existingPhones = new Set(contacts.map((c) => c.phone.replace(/[^\d]/g, "")));
    const added: WaContact[] = [];

    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(",").map((v) => v.replace(/^"|"$/g, "").trim());
      if (i === 0 && /name|பெயர்/i.test(cols[0]) && /phone|எண்|whatsapp/i.test(cols[1] || "")) {
        continue;
      }
      const cName = cols[0] || "";
      const norm = normalizePhoneE164(cols[1] || "");
      const key = norm.replace(/[^\d]/g, "");
      if (!cName || key.length < 7 || existingPhones.has(key)) continue;
      existingPhones.add(key);
      const tags = (cols[2] || "IMPORTED")
        .split(";")
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean);
      added.push({
        id: `cnt_csv_${Date.now()}_${added.length}`,
        name: cName,
        phone: norm,
        tags: tags.length ? tags : ["IMPORTED"],
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      });
    }

    if (added.length > 0) {
      onBulkAddContacts(added);
      setNotice(`CSV-இலிருந்து ${added.length} தொடர்புகள் சேர்க்கப்பட்டன.`);
    } else {
      setNotice("CSV-இல் புதிய சரியான தொடர்புகள் காணப்படவில்லை (Format: Name,Phone,Tag).");
    }
    e.target.value = "";
  };

  const handleExportCsv = () => {
    const rows = [
      "Name,Phone,Tags,Grade",
      ...contacts.map((c) =>
        [c.name, c.phone, c.tags.join(";"), c.grade || ""]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agaram-whatsapp-contacts.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">தொடர்புப் பட்டியல் (Contacts)</h3>
          <p className="text-xs text-slate-500">
            இலங்கை எண்கள் (`07XXXXXXXX`) தானாக `+947XXXXXXXX` வடிவத்திற்கு மாற்றப்படும்.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncFromStudents}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5" />
            {syncing ? "இணைக்கிறது..." : "மாணவர்களிலிருந்து சேர்"}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" /> CSV Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Manual Add Form */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-4"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="பெயர்"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0771234567 அல்லது +9477..."
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <input
          type="text"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder="Tags (எ.கா. GRADE_10, VIP)"
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" /> சேர்
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="பெயர், எண் அல்லது தரம் தேடவும்..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={selectedTag}
          onChange={(e) => setSelectedTag(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        >
          {allTags.map((t) => (
            <option key={t} value={t}>
              {t === "ALL" ? "அனைத்துக் குழுக்கள்" : t}
            </option>
          ))}
        </select>
      </div>

      {/* Contacts Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-slate-600">
              <th className="px-4 py-3 font-semibold">பெயர்</th>
              <th className="px-4 py-3 font-semibold">WhatsApp எண்</th>
              <th className="px-4 py-3 font-semibold">குழுக்கள் (Tags)</th>
              <th className="px-4 py-3 font-semibold text-right">நீக்கு</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                  தொடர்புகள் எதுவும் இல்லை. மேலே “மாணவர்களிலிருந்து சேர்” அழுத்தி உடனே இறக்குமதி செய்யலாம்!
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {c.name}
                    {c.grade && (
                      <span className="ml-2 text-[10px] font-normal text-slate-500">
                        ({c.grade})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700">{c.phone}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteContact(c.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="நீக்கு"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
