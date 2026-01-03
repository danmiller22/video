// Deno Deploy entry: main.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { serveDir } from "https://deno.land/std@0.224.0/http/file_server.ts";

const BOT_TOKEN = Deno.env.get("BOT_TOKEN") ?? "";
const CHAT_ID = Deno.env.get("CHAT_ID") ?? "";
const TOPIC_ID = Deno.env.get("TOPIC_ID") ?? "";
const MAX_VIDEO_MB = Number(Deno.env.get("MAX_VIDEO_MB") ?? "20");

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function esc(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function fmtLocal(d: Date) {
  // Human-readable timestamp
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function sendToTelegram(params: {
  caption: string;
  video: File;
}) {
  if (!BOT_TOKEN) throw new Error("BOT_TOKEN is missing");
  if (!CHAT_ID) throw new Error("CHAT_ID is missing");

  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendVideo`;

  const fd = new FormData();
  fd.set("chat_id", CHAT_ID);
  if (TOPIC_ID) fd.set("message_thread_id", TOPIC_ID);
  fd.set("caption", params.caption);
  fd.set("supports_streaming", "true");
  // Telegram accepts multipart file as "video"
  fd.set("video", params.video, params.video.name || "video.mp4");

  const resp = await fetch(url, { method: "POST", body: fd });
  const text = await resp.text();

  if (!resp.ok) {
    throw new Error(`Telegram HTTP ${resp.status}: ${text}`);
  }

  // try parse json for ok=false
  try {
    const j = JSON.parse(text);
    if (!j?.ok) throw new Error(`Telegram error: ${text}`);
  } catch {
    // ignore
  }
}

function badRequest(msg: string) {
  return json({ ok: false, error: msg }, 400);
}

serve(async (req) => {
  const { pathname } = new URL(req.url);

  // Health
  if (pathname === "/health") return json({ ok: true });

  // Submit endpoint
  if (pathname === "/submit" && req.method === "POST") {
    try {
      const form = await req.formData();

      const event_type = String(form.get("event_type") || "");
      const truck_number = String(form.get("truck_number") || "");
      const driver_first = String(form.get("driver_first") || "");
      const driver_last = String(form.get("driver_last") || "");
      const trailer_pick = String(form.get("trailer_pick") || "none");
      const trailer_drop = String(form.get("trailer_drop") || "none");
      const notes = String(form.get("notes") || "");
      const lat = Number(form.get("lat") || NaN);
      const lng = Number(form.get("lng") || NaN);

      const video = form.get("video");
      if (!(video instanceof File)) return badRequest("video required");
      if (!video.type.startsWith("video/")) return badRequest("file must be video/*");

      const maxBytes = Math.max(1, MAX_VIDEO_MB) * 1024 * 1024;
      if (video.size > maxBytes) {
        return badRequest(`video is too large. Limit: ${MAX_VIDEO_MB}MB`);
      }

      if (!event_type || !truck_number || !driver_first || !driver_last) {
        return badRequest("Required fields: event_type, truck_number, driver_first, driver_last");
      }
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return badRequest("Location required (lat/lng)");
      }

      const when = fmtLocal(new Date());
      const mapLink = `https://maps.google.com/?q=${lat},${lng}`;

      const caption =
        `🚚 US Team Fleet — ${esc(event_type)}\n` +
        `When: ${when}\n` +
        `Truck #: ${esc(truck_number)}\n` +
        `Driver: ${esc(driver_first)} ${esc(driver_last)}\n` +
        `Hook: ${esc(trailer_pick || "none")}\n` +
        `Drop: ${esc(trailer_drop || "none")}\n` +
        `Location: ${lat.toFixed(5)}, ${lng.toFixed(5)} — ${mapLink}\n` +
        `Notes: ${esc(notes || "-")}`;

      await sendToTelegram({ caption, video });

      return json({ ok: true });
    } catch (e) {
      console.error("submit error:", e);
      return json({ ok: false, error: String(e?.message || e) }, 500);
    }
  }

  // Static
  if (req.method === "GET" || req.method === "HEAD") {
    // serve index on /
    if (pathname === "/") {
      return serveDir(req, { fsRoot: "static", urlRoot: "" });
    }
    return serveDir(req, { fsRoot: "static", urlRoot: "" });
  }

  return json({ ok: false, error: "not found" }, 404);
}, { port: 8000 });
