import { format, parseISO } from "date-fns";
import type { BookingStatus } from "./api/client";

/** The browser's IANA timezone, e.g. "Europe/Moscow". */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatDate(iso: string): string {
  return format(parseISO(iso), "d MMM yyyy");
}

export function formatTime(iso: string): string {
  return format(parseISO(iso), "HH:mm");
}

export function formatDateTime(iso: string): string {
  return format(parseISO(iso), "d MMM yyyy, HH:mm");
}

export function formatRange(startIso: string, endIso: string): string {
  return `${formatDate(startIso)} · ${formatTime(startIso)}–${formatTime(endIso)}`;
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Ожидает",
  accepted: "Подтверждено",
  cancelled: "Отменено",
  rejected: "Отклонено",
};

/** Maps a booking status to a shadcn <Badge> variant. */
export function statusVariant(
  status: BookingStatus,
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "accepted":
      return "default";
    case "pending":
      return "secondary";
    case "cancelled":
    case "rejected":
      return "destructive";
    default:
      return "outline";
  }
}
