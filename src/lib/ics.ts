/**
 * Builds and downloads an iCalendar (.ics) file of all-day events, entirely in the browser: no
 * server round trip and nothing about the user leaves the device. Works with Google Calendar,
 * Apple Calendar and Outlook (open or import the file).
 */
export interface CalendarEvent {
  /** Stable id, so re-importing the same file updates events instead of duplicating them. */
  uid: string;
  /** `yyyy-MM-dd` calendar date. */
  date: string;
  title: string;
  description?: string;
}

/** RFC 5545 text escaping: backslash, semicolon, comma and newlines. */
function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 characters are folded: continuation lines start with a space. */
function fold(line: string) {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 74) parts.push((i === 0 ? "" : " ") + line.slice(i, i + 74));
  return parts.join("\r\n");
}

const compactDate = (ymd: string) => ymd.replace(/-/g, "");

function nextDay(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10).replace(/-/g, "");
}

export function buildIcs(events: CalendarEvent[], calendarName: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//alertMe//Dividend calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
  ];

  for (const e of events) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(e.date)) continue; // unparseable CSE dates are skipped
    const day = e.date.slice(0, 10);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid.replace(/[^A-Za-z0-9._-]/g, "-")}@alertme`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate(day)}`,
      `DTEND;VALUE=DATE:${nextDay(day)}`,
      `SUMMARY:${escapeText(e.title)}`,
      ...(e.description ? [`DESCRIPTION:${escapeText(e.description)}`] : []),
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(events: CalendarEvent[], fileName: string, calendarName: string) {
  const blob = new Blob([buildIcs(events, calendarName)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".ics") ? fileName : `${fileName}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
