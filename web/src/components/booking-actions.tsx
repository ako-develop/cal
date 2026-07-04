"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { startOfDay, endOfDay, isBefore, startOfToday } from "date-fns";
import { Loader2 } from "lucide-react";
import { $api, type Booking, type Slot } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/error";
import { browserTimeZone, formatTime, formatRange } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

function useInvalidateBookings() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: ["get", "/bookings"] });
}

export function CancelBookingDialog({
  booking,
  open,
  onOpenChange,
}: {
  booking: Booking;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const invalidate = useInvalidateBookings();
  const cancel = $api.useMutation("post", "/bookings/{id}/cancel");

  function submit() {
    cancel.mutate(
      {
        params: { path: { id: booking.id } },
        body: { reason: reason.trim() || undefined },
      },
      {
        onSuccess: async () => {
          toast.success("Бронирование отменено");
          await invalidate();
          onOpenChange(false);
          setReason("");
        },
        onError: (err) => toast.error(errorMessage(err, "Не удалось отменить")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Отменить бронирование?</DialogTitle>
          <DialogDescription>
            {booking.title} — {formatRange(booking.start, booking.end)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="cancel-reason">Причина (необязательно)</Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Например: изменились планы"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Назад
          </Button>
          <Button
            variant="destructive"
            onClick={submit}
            disabled={cancel.isPending}
          >
            {cancel.isPending && <Loader2 className="size-4 animate-spin" />}
            Отменить бронь
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RescheduleBookingDialog({
  booking,
  open,
  onOpenChange,
}: {
  booking: Booking;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [slot, setSlot] = useState<Slot | null>(null);
  const invalidate = useInvalidateBookings();
  const reschedule = $api.useMutation("post", "/bookings/{id}/reschedule");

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
    {
      params: {
        query: {
          eventTypeId: booking.eventTypeId,
          from: range?.from ?? "",
          to: range?.to ?? "",
        },
      },
    },
    { enabled: open && !!range },
  );

  function submit() {
    if (!slot) return;
    reschedule.mutate(
      {
        params: { path: { id: booking.id } },
        body: { start: slot.start, end: slot.end },
      },
      {
        onSuccess: async () => {
          toast.success("Бронирование перенесено");
          await invalidate();
          onOpenChange(false);
          setSlot(null);
        },
        onError: (err) => toast.error(errorMessage(err, "Не удалось перенести")),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Перенести бронирование</DialogTitle>
          <DialogDescription>
            Текущее время: {formatRange(booking.start, booking.end)}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <Calendar
            mode="single"
            selected={date}
            onSelect={(d) => {
              setDate(d);
              setSlot(null);
            }}
            disabled={(d) => isBefore(d, startOfToday())}
          />
          <div className="min-w-40">
            <p className="mb-2 text-sm font-medium">Новое время</p>
            {slots.isLoading && (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            )}
            {slots.error && (
              <p className="text-sm text-destructive">{errorMessage(slots.error)}</p>
            )}
            {!slots.isLoading && (slots.data?.slots.length ?? 0) === 0 && (
              <p className="text-sm text-muted-foreground">Нет свободных слотов.</p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {slots.data?.slots.map((s) => (
                <Button
                  key={s.start}
                  size="sm"
                  variant={slot?.start === s.start ? "default" : "outline"}
                  onClick={() => setSlot(s)}
                >
                  {formatTime(s.start)}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Назад
          </Button>
          <Button onClick={submit} disabled={!slot || reschedule.isPending}>
            {reschedule.isPending && <Loader2 className="size-4 animate-spin" />}
            Перенести
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
