"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { startOfDay, endOfDay, isBefore, startOfToday } from "date-fns";
import { ArrowLeft, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { $api, type BookingCreateInput, type Slot } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/error";
import { browserTimeZone, formatTime, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function BookEventTypePage() {
  const params = useParams<{ id: string }>();
  const eventTypeId = params.id;

  const [date, setDate] = useState<Date | undefined>(new Date());
  const [slot, setSlot] = useState<Slot | null>(null);
  const [confirmed, setConfirmed] = useState<{ start: string; end: string } | null>(
    null,
  );

  const eventType = $api.useQuery("get", "/event-types/{id}", {
    params: { path: { id: eventTypeId } },
  });

  const range = useMemo(() => {
    if (!date) return null;
    return {
      from: startOfDay(date).toISOString(),
      to: endOfDay(date).toISOString(),
    };
  }, [date]);

  const slots = $api.useQuery(
    "get",
    "/slots",
    { params: { query: { eventTypeId, from: range?.from ?? "", to: range?.to ?? "" } } },
    { enabled: !!range },
  );

  const createBooking = $api.useMutation("post", "/bookings");

  function handleConfirm(input: BookingCreateInput) {
    // The spec's Booking schema marks id/status/createdAt as required readOnly;
    // they're server-managed, so we cast our write-only payload to satisfy it.
    createBooking.mutate(
      { body: input as never },
      {
        onSuccess: (booking) => {
          setConfirmed({ start: booking.start, end: booking.end });
          toast.success("Бронирование создано");
        },
        onError: (err) => toast.error(errorMessage(err, "Не удалось создать бронирование")),
      },
    );
  }

  if (confirmed) {
    return (
      <ConfirmationView
        title={eventType.data?.title ?? "Встреча"}
        start={confirmed.start}
        end={confirmed.end}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/book"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Все типы встреч
      </Link>

      {eventType.isLoading && <Skeleton className="h-24 w-full rounded-xl" />}
      {eventType.error && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Тип встречи не найден</CardTitle>
            <CardDescription>{errorMessage(eventType.error)}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {eventType.data && (
        <>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {eventType.data.title}
            </h1>
            {eventType.data.description && (
              <p className="text-muted-foreground">{eventType.data.description}</p>
            )}
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock className="size-4" />
              {eventType.data.durationMinutes} мин
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-[auto_1fr]">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Выберите дату</CardTitle>
              </CardHeader>
              <CardContent>
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(d) => {
                    setDate(d);
                    setSlot(null);
                  }}
                  disabled={(d) => isBefore(d, startOfToday())}
                />
              </CardContent>
            </Card>

            <SlotPicker
              loading={slots.isLoading && !!range}
              error={slots.error ? errorMessage(slots.error) : null}
              slots={slots.data?.slots ?? []}
              selected={slot}
              onSelect={setSlot}
            />
          </div>

          {slot && (
            <AttendeeForm
              eventTypeId={eventTypeId}
              eventTitle={eventType.data.title}
              slot={slot}
              submitting={createBooking.isPending}
              onSubmit={handleConfirm}
            />
          )}
        </>
      )}
    </div>
  );
}

function SlotPicker({
  loading,
  error,
  slots,
  selected,
  onSelect,
}: {
  loading: boolean;
  error: string | null;
  slots: Slot[];
  selected: Slot | null;
  onSelect: (s: Slot) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Свободное время</CardTitle>
        <CardDescription>Время в вашем часовом поясе ({browserTimeZone()})</CardDescription>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!loading && !error && slots.length === 0 && (
          <p className="text-sm text-muted-foreground">
            На выбранную дату нет свободных слотов.
          </p>
        )}
        {!loading && slots.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => {
              const active = selected?.start === s.start;
              return (
                <Button
                  key={s.start}
                  variant={active ? "default" : "outline"}
                  size="sm"
                  onClick={() => onSelect(s)}
                >
                  {formatTime(s.start)}
                </Button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AttendeeForm({
  eventTypeId,
  eventTitle,
  slot,
  submitting,
  onSubmit,
}: {
  eventTypeId: string;
  eventTitle: string;
  slot: Slot;
  submitting: boolean;
  onSubmit: (input: BookingCreateInput) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const valid = name.trim().length > 0 && /.+@.+\..+/.test(email);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    onSubmit({
      title: `${eventTitle} · ${name.trim()}`,
      description: notes.trim() || undefined,
      eventTypeId,
      start: slot.start,
      end: slot.end,
      attendees: [
        { name: name.trim(), email: email.trim(), timeZone: browserTimeZone() },
      ],
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ваши данные</CardTitle>
        <CardDescription>
          {formatDate(slot.start)} · {formatTime(slot.start)}–{formatTime(slot.end)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid max-w-md gap-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Имя</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Иван Иванов"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ivan@example.com"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="notes">Комментарий (необязательно)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Тема встречи, ссылки, пожелания…"
            />
          </div>
          <Button type="submit" disabled={!valid || submitting} className="w-fit">
            {submitting && <Loader2 className="size-4 animate-spin" />}
            Подтвердить бронирование
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ConfirmationView({
  title,
  start,
  end,
}: {
  title: string;
  start: string;
  end: string;
}) {
  return (
    <div className="mx-auto max-w-md py-8 text-center">
      <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
      <h1 className="mt-4 text-2xl font-semibold">Готово!</h1>
      <p className="mt-1 text-muted-foreground">
        «{title}» забронирована на {formatDate(start)}, {formatTime(start)}–
        {formatTime(end)}.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button asChild>
          <Link href="/bookings">Мои брони</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/book">Забронировать ещё</Link>
        </Button>
      </div>
    </div>
  );
}
