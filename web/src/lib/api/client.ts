import createFetchClient from "openapi-fetch";
import createClient from "openapi-react-query";
import type { paths, components } from "./schema";

/**
 * Base path for API calls. The browser hits the same-origin `/backend`
 * path, which Next.js rewrites to the real backend (see next.config.ts),
 * so there are no CORS concerns in local development.
 */
export const API_BASE = "/backend";

export const fetchClient = createFetchClient<paths>({
  baseUrl: API_BASE,
});

/** Typed TanStack Query hooks bound to the OpenAPI schema. */
export const $api = createClient(fetchClient);

// Convenient aliases for the schema models used across the UI.
export type Booking = components["schemas"]["Booking"];
/**
 * Fields the client sends when creating a booking. `id`, `status` and
 * `createdAt` are server-managed (marked `readOnly` in the spec), so we omit
 * them from the create payload.
 */
export type BookingCreateInput = Omit<Booking, "id" | "status" | "createdAt">;
export type BookingList = components["schemas"]["BookingList"];
export type BookingStatus = components["schemas"]["BookingStatus"];
export type EventType = components["schemas"]["EventType"];
export type Attendee = components["schemas"]["Attendee"];
export type Slot = components["schemas"]["Slot"];
export type ApiError = components["schemas"]["Error"];
