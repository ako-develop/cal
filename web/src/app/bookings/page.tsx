"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { isBefore, parseISO } from "date-fns";
import { CalendarPlus, MapPin, Users } from "lucide-react";
import { $api, type Booking, type BookingStatus } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/error";
import { formatRange, STATUS_LABEL, statusVariant } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CancelBookingDialog,
  RescheduleBookingDialog,
} from "@/components/booking-actions";

type StatusFilter = BookingStatus | "all";

const STATUS_OPTIONS: StatusFilter[] = [
  "all",
  "pending",
  "accepted",
  "cancelled",
  "rejected",
];

export default function BookingsPage() {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [status, setStatus] = useState<StatusFilter>("all");

  const { data, isLoading, error } = $api.useQuery("get", "/bookings", {
    params: {
      query: status === "all" ? {} : { status },
    },
  });

  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const items = data?.items ?? [];
    return {
      upcoming: items.filter((b) => !isBefore(parseISO(b.start), now)),
      past: items.filter((b) => isBefore(parseISO(b.start), now)),
    };
  }, [data]);

  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Мои брони</h1>
          <p className="text-muted-foreground">
            Управляйте бронированиями: переносите или отменяйте.
          </p>
        </div>
        <Button asChild>
          <Link href="/book">
            <CalendarPlus className="size-4" />
            Новая бронь
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="upcoming">
              Предстоящие{upcoming.length ? ` (${upcoming.length})` : ""}
            </TabsTrigger>
            <TabsTrigger value="past">
              Прошедшие{past.length ? ` (${past.length})` : ""}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((s) => (
              <SelectItem key={s} value={s}>
                {s === "all" ? "Все статусы" : STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      )}

      {error && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Не удалось загрузить брони</CardTitle>
            <CardDescription>{errorMessage(error)}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!isLoading && !error && list.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {tab === "upcoming" ? "Нет предстоящих броней" : "Нет прошедших броней"}
            </CardTitle>
            <CardDescription>
              {tab === "upcoming"
                ? "Забронируйте встречу, чтобы она появилась здесь."
                : "Здесь появятся завершённые встречи."}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="space-y-3">
        {list.map((b) => (
          <BookingCard key={b.id} booking={b} past={tab === "past"} />
        ))}
      </div>
    </div>
  );
}

function BookingCard({ booking, past }: { booking: Booking; past: boolean }) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);

  const canModify =
    !past && booking.status !== "cancelled" && booking.status !== "rejected";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{booking.title}</CardTitle>
            <CardDescription>{formatRange(booking.start, booking.end)}</CardDescription>
          </div>
          <Badge variant={statusVariant(booking.status)}>
            {STATUS_LABEL[booking.status]}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          {booking.attendees.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" />
              {booking.attendees.map((a) => a.name).join(", ")}
            </span>
          )}
          {booking.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" />
              {booking.location}
            </span>
          )}
        </div>
        {canModify && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRescheduleOpen(true)}
            >
              Перенести
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setCancelOpen(true)}
            >
              Отменить
            </Button>
          </div>
        )}
      </CardContent>

      {canModify && (
        <>
          <CancelBookingDialog
            booking={booking}
            open={cancelOpen}
            onOpenChange={setCancelOpen}
          />
          <RescheduleBookingDialog
            booking={booking}
            open={rescheduleOpen}
            onOpenChange={setRescheduleOpen}
          />
        </>
      )}
    </Card>
  );
}
