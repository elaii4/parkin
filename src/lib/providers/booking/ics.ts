/**
 * Generador RFC 5545 de eventos .ics (browser-safe, sin dependencias de Node).
 */

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Convierte descripciones como "2026-12-12 20:00" o "Hoy sábado 20:30"
 * en una fecha UTC válida (asumiendo UTC-5 Panamá/MX cuando no hay zona horaria explícita).
 */
export function resolveEventWindow(dateTime: string): { start: Date; end: Date } {
  const isoDateMatch = dateTime.match(/(\d{4})-(\d{2})-(\d{2})/);
  const timeMatch = dateTime.match(/(\d{1,2}):(\d{2})/);

  const localNow = new Date(Date.now() - 5 * 60 * 60 * 1000);
  const year = isoDateMatch ? Number(isoDateMatch[1]) : localNow.getUTCFullYear();
  const month = isoDateMatch ? Number(isoDateMatch[2]) - 1 : localNow.getUTCMonth();
  const day = isoDateMatch ? Number(isoDateMatch[3]) : localNow.getUTCDate();
  const hour = timeMatch ? Number(timeMatch[1]) : 20;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;

  const startUtcMs = Date.UTC(year, month, day, hour + 5, minute, 0);
  const start = new Date(startUtcMs);
  const end = new Date(startUtcMs + 3 * 60 * 60 * 1000);
  return { start, end };
}

export function buildIcsCalendar(params: {
  confirmationCode: string;
  roomId: string;
  venueName: string;
  address: string;
  dateTime: string;
  partySize: number;
  organizerName: string;
}): string {
  const { start, end } = resolveEventWindow(params.dateTime);
  const dtStamp = formatIcsUtc(new Date());
  const safeUid = `${params.confirmationCode}-${params.roomId}`.replace(
    /[\r\n\s]/g,
    ""
  );

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Parkin Multi-Agent//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${safeUid}@parkin.app`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(`Parkin @ ${params.venueName}`)}`,
    `LOCATION:${escapeIcsText(params.address)}`,
    `DESCRIPTION:${escapeIcsText(
      `Reserva confirmada (${params.confirmationCode}) para ${params.partySize} personas. Organiza: ${params.organizerName}.`
    )}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
