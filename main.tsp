import "@typespec/http";

using Http;

@service(#{ title: "Booking Service" })
namespace BookingService;

// ============================================================
// Общие типы
// ============================================================

@error
model Error {
  code: int32;
  message: string;
}

/** Статус бронирования */
union BookingStatus {
  "pending",
  "accepted",
  "cancelled",
  "rejected",
}

// ============================================================
// Модели
// ============================================================

/** Участник встречи (гость) */
model Attendee {
  name: string;
  email: string;
  /** IANA timezone, напр. "Europe/Moscow" */
  timeZone: string;
}

/** Тип встречи — шаблон, который можно бронировать */
model EventType {
  @visibility(Lifecycle.Read)
  id: string;

  title: string;
  description?: string;

  /** URL-slug, напр. "30min" */
  slug: string;

  /** Длительность встречи в минутах */
  durationMinutes: int32;
}

/** Бронирование */
model Booking {
  @visibility(Lifecycle.Read)
  id: string;

  title: string;
  description?: string;

  /** Тип встречи, по которому создано бронирование */
  eventTypeId: string;

  start: utcDateTime;
  end: utcDateTime;

  @visibility(Lifecycle.Read)
  status: BookingStatus;

  attendees: Attendee[];

  /** Место встречи или ссылка на видеозвонок */
  location?: string;

  @visibility(Lifecycle.Read)
  createdAt: utcDateTime;
}

model BookingList {
  items: Booking[];
  total: int32;
}

/** Свободный слот времени */
model Slot {
  start: utcDateTime;
  end: utcDateTime;
}

model SlotList {
  slots: Slot[];
}

model CancelRequest {
  reason?: string;
}

model RescheduleRequest {
  start: utcDateTime;
  end: utcDateTime;
}

// ============================================================
// Эндпоинты
// ============================================================

@route("/event-types")
@tag("EventTypes")
interface EventTypes {
  /** Список типов встреч */
  @get list(): EventType[] | Error;

  /** Получить тип встречи */
  @get read(@path id: string): EventType | Error;

  /** Создать тип встречи */
  @post create(@body body: EventType): EventType | Error;

  /** Обновить тип встречи */
  @patch update(@path id: string, @body body: MergePatchUpdate<EventType>): EventType | Error;

  /** Удалить тип встречи */
  @delete delete(@path id: string): void | Error;
}

@route("/slots")
@tag("Availability")
interface Slots {
  /** Получить свободные слоты для типа встречи в диапазоне дат */
  @get list(
    @query eventTypeId: string,
    @query from: utcDateTime,
    @query to: utcDateTime,
  ): SlotList | Error;
}

@route("/bookings")
@tag("Bookings")
interface Bookings {
  /** Список бронирований с фильтрами (upcoming / past / calendar view) */
  @get list(
    @query status?: BookingStatus,
    @query view?: "list" | "calendar",
    @query from?: utcDateTime,
    @query to?: utcDateTime,
  ): BookingList | Error;

  /** Получить бронирование */
  @get read(@path id: string): Booking | Error;

  /** Создать бронирование */
  @post create(@body body: Booking): Booking | Error;

  /** Отменить бронирование */
  @route("{id}/cancel")
  @post
  cancel(@path id: string, @body body: CancelRequest): Booking | Error;

  /** Перенести бронирование на другое время */
  @route("{id}/reschedule")
  @post
  reschedule(@path id: string, @body body: RescheduleRequest): Booking | Error;
}
