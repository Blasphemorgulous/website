export interface CalendarEventData {
  title: string;
  description: string;
  location: string;
  gmapsUrl?: string;
  startDate: Date;
  endDate: Date;
}

function formatDateToICS(date: Date): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : n);
  const year = date.getUTCFullYear();
  const month = pad(date.getUTCMonth() + 1);
  const day = pad(date.getUTCDate());
  const hours = pad(date.getUTCHours());
  const minutes = pad(date.getUTCMinutes());
  const seconds = pad(date.getUTCSeconds());
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

export function getGoogleCalendarUrl(event: CalendarEventData): string {
  const startStr = formatDateToICS(event.startDate);
  const endStr = formatDateToICS(event.endDate);

  const fullLocation = event.gmapsUrl
    ? `${event.location} (${event.gmapsUrl})`
    : event.location;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    details: `${event.description}\n\nDipublikasikan di Maharakyat.`,
    location: fullLocation,
    dates: `${startStr}/${endStr}`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(event: CalendarEventData): void {
  const startStr = formatDateToICS(event.startDate);
  const endStr = formatDateToICS(event.endDate);
  const nowStr = formatDateToICS(new Date());

  const fullLocation = event.gmapsUrl
    ? `${event.location} (${event.gmapsUrl})`
    : event.location;

  const cleanDescription = event.description.replace(/\n/g, "\\n");

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Maharakyat//Jadwal Kegiatan//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:event-${Date.now()}@maharakyat.web.app`,
    `DTSTAMP:${nowStr}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:${event.title}`,
    `DESCRIPTION:${cleanDescription}`,
    `LOCATION:${fullLocation}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${event.title.replace(/[^a-zA-Z0-9]/g, "-")}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
