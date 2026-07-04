"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, Pencil, Plus, Trash2, Loader2 } from "lucide-react";
import { $api, type EventType } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

function useInvalidateEventTypes() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: ["get", "/event-types"] });
}

export default function EventTypesPage() {
  const { data, isLoading, error } = $api.useQuery("get", "/event-types");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EventType | null>(null);
  const [deleting, setDeleting] = useState<EventType | null>(null);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(et: EventType) {
    setEditing(et);
    setFormOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Типы встреч</h1>
          <p className="text-muted-foreground">
            Шаблоны, которые гости могут бронировать.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          Новый тип
        </Button>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      )}

      {error && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Не удалось загрузить</CardTitle>
            <CardDescription>{errorMessage(error)}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {data && data.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Пока нет типов встреч</CardTitle>
            <CardDescription>Создайте первый тип, чтобы принимать брони.</CardDescription>
          </CardHeader>
        </Card>
      )}

      {data && data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.map((et) => (
            <Card key={et.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{et.title}</CardTitle>
                    {et.description && (
                      <CardDescription>{et.description}</CardDescription>
                    )}
                  </div>
                  <Badge variant="outline">/{et.slug}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="size-4" />
                  {et.durationMinutes} мин
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(et)}>
                    <Pencil className="size-4" />
                    Изменить
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setDeleting(et)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <EventTypeFormDialog
        key={editing?.id ?? "new"}
        eventType={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
      <DeleteEventTypeDialog
        eventType={deleting}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

function EventTypeFormDialog({
  eventType,
  open,
  onOpenChange,
}: {
  eventType: EventType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isEdit = !!eventType;
  const invalidate = useInvalidateEventTypes();
  const create = $api.useMutation("post", "/event-types");
  const update = $api.useMutation("patch", "/event-types/{id}");
  const pending = create.isPending || update.isPending;

  const [title, setTitle] = useState(eventType?.title ?? "");
  const [slug, setSlug] = useState(eventType?.slug ?? "");
  const [duration, setDuration] = useState(String(eventType?.durationMinutes ?? 30));
  const [description, setDescription] = useState(eventType?.description ?? "");

  const durationNum = Number(duration);
  const valid =
    title.trim().length > 0 &&
    slug.trim().length > 0 &&
    Number.isFinite(durationNum) &&
    durationNum > 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;

    const onDone = async (msg: string) => {
      toast.success(msg);
      await invalidate();
      onOpenChange(false);
    };
    const onFail = (err: unknown) => toast.error(errorMessage(err));

    if (isEdit) {
      update.mutate(
        {
          params: { path: { id: eventType.id } },
          body: {
            title: title.trim(),
            slug: slug.trim(),
            durationMinutes: durationNum,
            description: description.trim() || null,
          },
          headers: { "Content-Type": "application/merge-patch+json" },
        },
        { onSuccess: () => onDone("Тип встречи обновлён"), onError: onFail },
      );
    } else {
      create.mutate(
        {
          // id is server-managed (readOnly); cast the write payload to satisfy the type.
          body: {
            title: title.trim(),
            slug: slug.trim(),
            durationMinutes: durationNum,
            description: description.trim() || undefined,
          } as never,
        },
        { onSuccess: () => onDone("Тип встречи создан"), onError: onFail },
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Изменить тип встречи" : "Новый тип встречи"}</DialogTitle>
          <DialogDescription>
            Заполните параметры шаблона встречи.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="et-title">Название</Label>
            <Input
              id="et-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Знакомство, 30 минут"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="et-slug">Slug</Label>
              <Input
                id="et-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="30min"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="et-duration">Длительность (мин)</Label>
              <Input
                id="et-duration"
                type="number"
                min={1}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="et-description">Описание (необязательно)</Label>
            <Textarea
              id="et-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={!valid || pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? "Сохранить" : "Создать"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteEventTypeDialog({
  eventType,
  onClose,
}: {
  eventType: EventType | null;
  onClose: () => void;
}) {
  const invalidate = useInvalidateEventTypes();
  const del = $api.useMutation("delete", "/event-types/{id}");

  function submit() {
    if (!eventType) return;
    del.mutate(
      { params: { path: { id: eventType.id } } },
      {
        onSuccess: async () => {
          toast.success("Тип встречи удалён");
          await invalidate();
          onClose();
        },
        onError: (err) => toast.error(errorMessage(err, "Не удалось удалить")),
      },
    );
  }

  return (
    <Dialog open={!!eventType} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Удалить тип встречи?</DialogTitle>
          <DialogDescription>
            «{eventType?.title}» будет удалён без возможности восстановления.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="destructive" onClick={submit} disabled={del.isPending}>
            {del.isPending && <Loader2 className="size-4 animate-spin" />}
            Удалить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
