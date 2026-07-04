"use client";

import Link from "next/link";
import { Clock, ArrowRight } from "lucide-react";
import { $api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/error";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function BookPage() {
  const { data, isLoading, error } = $api.useQuery("get", "/event-types");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Забронировать встречу</h1>
        <p className="text-muted-foreground">
          Выберите тип встречи, чтобы подобрать удобное время.
        </p>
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
            <CardTitle className="text-destructive">Не удалось загрузить типы встреч</CardTitle>
            <CardDescription>{errorMessage(error)}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {data && data.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Пока нет типов встреч</CardTitle>
            <CardDescription>
              Создайте первый тип встречи в разделе «Типы встреч».
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {data && data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.map((et) => (
            <Link key={et.id} href={`/book/${et.id}`} className="group">
              <Card className="h-full transition-colors group-hover:border-primary/50">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2">
                    <span>{et.title}</span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </CardTitle>
                  {et.description && (
                    <CardDescription>{et.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="size-4" />
                  {et.durationMinutes} мин
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
