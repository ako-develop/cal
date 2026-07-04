// Zero-dependency mock of the Booking Service API (see ../main.tsp).
// In-memory data, regenerated on each restart. For local development/demo only.
import { createServer } from "node:http";

const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;

// ---------------------------------------------------------------------------
// In-memory store + seed data
// ---------------------------------------------------------------------------
let etSeq = 0;
let bkSeq = 0;
const nextEtId = () => `et_${++etSeq}`;
const nextBkId = () => `bk_${++bkSeq}`;

/** @type {Map<string, any>} */
const eventTypes = new Map();
/** @type {Map<string, any>} */
const bookings = new Map();

function seed() {
  for (const et of [
    { title: "Знакомство", slug: "intro", durationMinutes: 15, description: "Короткий созвон, чтобы познакомиться." },
    { title: "Консультация 30 минут", slug: "30min", durationMinutes: 30, description: "Обсуждение задачи и вариантов." },
    { title: "Глубокая сессия", slug: "60min", durationMinutes: 60, description: "Разбор проекта в деталях." },
  ]) {
    const id = nextEtId();
    eventTypes.set(id, { id, ...et });
  }

  // One upcoming booking so the "Мои брони" screen isn't empty.
  const firstEt = [...eventTypes.values()][1];
  const start = new Date(Date.now() + 26 * 3600e3); // ~tomorrow
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(start.getTime() + firstEt.durationMinutes * 60e3);
  const id = nextBkId();
  bookings.set(id, {
    id,
    title: `${firstEt.title} · Пример`,
    description: "Демонстрационная бронь",
    eventTypeId: firstEt.id,
    start: start.toISOString(),
    end: end.toISOString(),
    status: "accepted",
    attendees: [{ name: "Пример Гость", email: "guest@example.com", timeZone: "Europe/Moscow" }],
    location: "https://meet.example.com/demo",
    createdAt: new Date().toISOString(),
  });
}
seed();

// ---------------------------------------------------------------------------
// Slot generation: business hours 09:00–18:00 (local to the requested day),
// stepped by the event type's duration, skipping past times and busy slots.
// ---------------------------------------------------------------------------
function generateSlots(eventTypeId, fromIso, toIso) {
  const et = eventTypes.get(eventTypeId);
  if (!et) return [];
  const fromMs = Date.parse(fromIso);
  const toMs = Date.parse(toIso);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return [];

  const durMs = et.durationMinutes * 60e3;
  const now = Date.now();

  // Existing bookings for this event type (to mark times busy).
  const busy = [...bookings.values()]
    .filter((b) => b.eventTypeId === eventTypeId && b.status !== "cancelled" && b.status !== "rejected")
    .map((b) => [Date.parse(b.start), Date.parse(b.end)]);

  const slots = [];
  // `from` is the client's local midnight expressed in UTC, so from+9h == local 09:00.
  const dayStart = fromMs + 9 * 3600e3;
  const dayEnd = fromMs + 18 * 3600e3;
  for (let t = dayStart; t + durMs <= dayEnd; t += durMs) {
    if (t < fromMs || t + durMs > toMs) continue;
    if (t <= now) continue; // no slots in the past
    const overlaps = busy.some(([bs, be]) => t < be && t + durMs > bs);
    if (overlaps) continue;
    slots.push({ start: new Date(t).toISOString(), end: new Date(t + durMs).toISOString() });
  }
  return slots;
}

// ---------------------------------------------------------------------------
// Tiny routing helpers
// ---------------------------------------------------------------------------
const json = (res, status, body) => {
  const payload = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(payload);
};
const err = (res, code, message) => json(res, code, { code, message });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------
const server = createServer(async (req, res) => {
  const method = req.method ?? "GET";
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const q = url.searchParams;

  if (method === "OPTIONS") return json(res, 204, undefined);

  try {
    // --- /event-types ---
    if (path === "/event-types" && method === "GET") {
      return json(res, 200, [...eventTypes.values()]);
    }
    if (path === "/event-types" && method === "POST") {
      const body = await readBody(req);
      if (!body.title || !body.slug || !body.durationMinutes) {
        return err(res, 400, "title, slug и durationMinutes обязательны");
      }
      const id = nextEtId();
      const et = {
        id,
        title: body.title,
        description: body.description ?? undefined,
        slug: body.slug,
        durationMinutes: Number(body.durationMinutes),
      };
      eventTypes.set(id, et);
      return json(res, 200, et);
    }

    let m = path.match(/^\/event-types\/([^/]+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      const et = eventTypes.get(id);
      if (!et) return err(res, 404, "Тип встречи не найден");
      if (method === "GET") return json(res, 200, et);
      if (method === "PATCH") {
        const patch = await readBody(req);
        for (const k of ["title", "slug", "durationMinutes", "description"]) {
          if (k in patch) {
            if (k === "description" && patch[k] === null) delete et.description;
            else if (k === "durationMinutes") et[k] = Number(patch[k]);
            else et[k] = patch[k];
          }
        }
        eventTypes.set(id, et);
        return json(res, 200, et);
      }
      if (method === "DELETE") {
        eventTypes.delete(id);
        return json(res, 204, undefined);
      }
    }

    // --- /slots ---
    if (path === "/slots" && method === "GET") {
      const eventTypeId = q.get("eventTypeId");
      const from = q.get("from");
      const to = q.get("to");
      if (!eventTypeId || !from || !to) {
        return err(res, 400, "eventTypeId, from и to обязательны");
      }
      if (!eventTypes.has(eventTypeId)) return err(res, 404, "Тип встречи не найден");
      return json(res, 200, { slots: generateSlots(eventTypeId, from, to) });
    }

    // --- /bookings ---
    if (path === "/bookings" && method === "GET") {
      const status = q.get("status");
      const from = q.get("from");
      const to = q.get("to");
      let items = [...bookings.values()];
      if (status) items = items.filter((b) => b.status === status);
      if (from) items = items.filter((b) => Date.parse(b.start) >= Date.parse(from));
      if (to) items = items.filter((b) => Date.parse(b.start) <= Date.parse(to));
      items.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
      return json(res, 200, { items, total: items.length });
    }
    if (path === "/bookings" && method === "POST") {
      const body = await readBody(req);
      if (!body.title || !body.eventTypeId || !body.start || !body.end) {
        return err(res, 400, "title, eventTypeId, start и end обязательны");
      }
      const id = nextBkId();
      const booking = {
        id,
        title: body.title,
        description: body.description ?? undefined,
        eventTypeId: body.eventTypeId,
        start: body.start,
        end: body.end,
        status: "accepted",
        attendees: Array.isArray(body.attendees) ? body.attendees : [],
        location: body.location ?? undefined,
        createdAt: new Date().toISOString(),
      };
      bookings.set(id, booking);
      return json(res, 200, booking);
    }

    m = path.match(/^\/bookings\/([^/]+)$/);
    if (m && method === "GET") {
      const b = bookings.get(decodeURIComponent(m[1]));
      if (!b) return err(res, 404, "Бронирование не найдено");
      return json(res, 200, b);
    }

    m = path.match(/^\/bookings\/([^/]+)\/cancel$/);
    if (m && method === "POST") {
      const b = bookings.get(decodeURIComponent(m[1]));
      if (!b) return err(res, 404, "Бронирование не найдено");
      const body = await readBody(req);
      b.status = "cancelled";
      if (body.reason) b.cancelReason = body.reason;
      return json(res, 200, b);
    }

    m = path.match(/^\/bookings\/([^/]+)\/reschedule$/);
    if (m && method === "POST") {
      const b = bookings.get(decodeURIComponent(m[1]));
      if (!b) return err(res, 404, "Бронирование не найдено");
      const body = await readBody(req);
      if (!body.start || !body.end) return err(res, 400, "start и end обязательны");
      b.start = body.start;
      b.end = body.end;
      return json(res, 200, b);
    }

    return err(res, 404, `Не найдено: ${method} ${path}`);
  } catch (e) {
    return err(res, 400, e instanceof Error ? e.message : "Ошибка запроса");
  }
});

server.listen(PORT, () => {
  console.log(`Mock Booking Service API on http://localhost:${PORT}`);
});
