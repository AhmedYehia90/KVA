"use client";

import {useId, useMemo, useRef, useState} from "react";
import Link from "next/link";
import {formatScheduledTime} from "@/lib/scheduling/format";
import {addScheduleDays, filterSchedule, flightStatus, scheduleDate, scheduleWeek, type ScheduledFlight, type ScheduleBooking, type FlightStatus} from "@/lib/scheduling/view";
import {bookScheduledFlight, cancelScheduledBooking} from "./actions";
import styles from "./schedule.module.css";

export default function ScheduleView({flights, bookings, locale, today}: {
  flights: ScheduledFlight[]; bookings: ScheduleBooking[]; locale: string; today: string;
}) {
  const ar = locale === "ar";
  const lang = ar ? "ar-EG" : "en-GB";
  const timeZone = flights[0]?.display_timezone || "Africa/Cairo";
  const dates = useMemo(() => [...new Set(flights.map(f => scheduleDate(f.departure_at, timeZone)))].sort(), [flights, timeZone]);
  const initialDate = dates.find(d => d >= today) || dates[0] || today;
  const [week, setWeek] = useState(() => scheduleWeek(initialDate));
  const [date, setDate] = useState("");
  const [destination, setDestination] = useState("");
  const [aircraft, setAircraft] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useState<"table" | "list">("table");
  const [selected, setSelected] = useState<ScheduledFlight | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const statusLabels: Record<FlightStatus, string> = {
    available: ar ? "متاحة" : "Available", booked: ar ? "محجوزة" : "Booked", mine: ar ? "حجزي" : "My booking"
  };
  const all = ar ? "الكل" : "All";
  const destinations = [...new Set(flights.map(f => f.arrival))].sort();
  const aircraftOptions = [...new Set(flights.map(f => f.registration))].sort();
  const weekFlights = useMemo(() => filterSchedule(flights, bookings, {week, date: "", destination, aircraft, status, timeZone}), [flights, bookings, week, destination, aircraft, status, timeZone]);
  const visible = date ? weekFlights.filter(f => scheduleDate(f.departure_at, timeZone) === date) : weekFlights;
  const counts = new Map<string, number>();
  for (const f of weekFlights) {
    const key = scheduleDate(f.departure_at, timeZone);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const number = (value: number) => new Intl.NumberFormat(lang).format(value);
  const dayLabel = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, {...options, timeZone: "UTC"}).format(new Date(`${value}T12:00:00Z`));
  const time = (value: string) => new Intl.DateTimeFormat(lang, {timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23"}).format(new Date(value));
  const changeWeek = (days: number) => {setWeek(addScheduleDays(week, days)); setDate("");};
  const reset = () => {setDate(""); setDestination(""); setAircraft(""); setStatus(""); setWeek(scheduleWeek(initialDate));};
  function openFlight(flight: ScheduledFlight, element: HTMLElement) {
    trigger.current = element;
    setSelected(flight);
    dialog.current?.showModal();
  }
  const own = selected ? bookings.find(b => b.scheduled_flight_id === selected.id) : undefined;

  return <div className={styles.schedule} dir={ar ? "rtl" : "ltr"}>
    <div className={styles.filters} aria-label={ar ? "فلاتر الرحلات" : "Flight filters"}>
      <label>{ar ? "التاريخ" : "Date"}<input aria-label={ar ? "التاريخ" : "Date"} type="date" value={date} onChange={e => {setDate(e.target.value); if (e.target.value) setWeek(scheduleWeek(e.target.value));}}/></label>
      <label>{ar ? "الوجهة" : "Destination"}<select aria-label={ar ? "الوجهة" : "Destination"} value={destination} onChange={e => setDestination(e.target.value)}><option value="">{all}</option>{destinations.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
      <label>{ar ? "الطائرة" : "Aircraft"}<select aria-label={ar ? "الطائرة" : "Aircraft"} value={aircraft} onChange={e => setAircraft(e.target.value)}><option value="">{all}</option>{aircraftOptions.map(v => <option key={v} value={v}>{v}</option>)}</select></label>
      <label>{ar ? "الحالة" : "Status"}<select aria-label={ar ? "الحالة" : "Status"} value={status} onChange={e => setStatus(e.target.value)}><option value="">{all}</option>{Object.entries(statusLabels).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
      <button type="button" className={styles.control} onClick={reset}>{ar ? "مسح الفلاتر" : "Reset filters"}</button>
    </div>
    <section className={styles.week} aria-label={ar ? "العرض الأسبوعي" : "Weekly overview"}>
      <div className={styles.weekHeading}>
        <button type="button" className={styles.control} onClick={() => changeWeek(-7)}>{ar ? "الأسبوع السابق" : "Previous week"}</button>
        <h2>{dayLabel(week, {day: "numeric", month: "short"})} – {dayLabel(addScheduleDays(week, 6), {day: "numeric", month: "short", year: "numeric"})}</h2>
        <button type="button" className={styles.control} onClick={() => changeWeek(7)}>{ar ? "الأسبوع التالي" : "Next week"}</button>
      </div>
      <div className={styles.days}>{Array.from({length: 7}, (_, i) => {
        const day = addScheduleDays(week, i);
        return <button key={day} type="button" aria-pressed={date === day} className={styles.day} onClick={() => setDate(date === day ? "" : day)}>
          <span>{dayLabel(day, {weekday: "short"})}</span><strong>{dayLabel(day, {day: "numeric", month: "short"})}</strong><small>{number(counts.get(day) || 0)} {ar ? "رحلة" : "flights"}</small>
        </button>;
      })}</div>
      {date && <button type="button" className={styles.control} onClick={() => setDate("")}>{ar ? "عرض الأسبوع كاملًا" : "Show whole week"}</button>}
    </section>
    <div className={styles.toolbar}>
      <p role="status" aria-live="polite">{number(visible.length)} {ar ? "رحلة" : "flights"} · {ar ? "المواعيد حسب" : "Times in"} <bdi>{timeZone}</bdi></p>
      <div className={styles.toggle} aria-label={ar ? "طريقة العرض" : "View mode"}>
        <button type="button" aria-pressed={view === "table"} onClick={() => setView("table")}>{ar ? "جدول" : "Table"}</button>
        <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>{ar ? "قائمة" : "List"}</button>
      </div>
    </div>
    {!visible.length ? <p className={styles.empty}>{ar ? "لا توجد رحلات مطابقة في هذا الأسبوع. غيّر التاريخ أو امسح الفلاتر." : "No matching flights this week. Change the date or reset the filters."}</p> : view === "table" ?
      <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={ar ? "جدول الرحلات، قابل للتمرير أفقيًا" : "Flight table, horizontally scrollable"}>
        <table className={styles.table}><caption className={styles.srOnly}>{ar ? "اضغط على الرحلة لعرض تفاصيلها" : "Select a flight to open its details"}</caption>
          <thead><tr>{(ar ? ["الرحلة", "التاريخ", "المسار", "الإقلاع", "الوصول", "الطائرة", "الحالة"] : ["Flight", "Date", "Route", "Departure", "Arrival", "Aircraft", "Status"]).map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead>
          <tbody>{visible.map(f => <tr key={f.id} onClick={e => {if (!(e.target as HTMLElement).closest("button")) openFlight(f, e.currentTarget.querySelector("button")!);}}>
            <td><button type="button" className={styles.flightLink} aria-haspopup="dialog" aria-label={`${ar ? "تفاصيل الرحلة" : "Flight details"} ${f.flight_number}`} onClick={e => openFlight(f, e.currentTarget)}><bdi>{f.flight_number}</bdi></button></td>
            <td><time dateTime={f.departure_at}>{dayLabel(scheduleDate(f.departure_at, timeZone), {day: "numeric", month: "short"})}</time></td>
            <td><bdi dir="ltr">{f.departure} → {f.arrival}</bdi></td><td><time dateTime={f.departure_at}>{time(f.departure_at)}</time></td>
            <td><time dateTime={f.arrival_at}>{time(f.arrival_at)}</time>{scheduleDate(f.arrival_at, timeZone) !== scheduleDate(f.departure_at, timeZone) && <small className={styles.nextDay}>{dayLabel(scheduleDate(f.arrival_at, timeZone), {day: "numeric", month: "short"})}</small>}</td>
            <td><bdi>{f.registration}</bdi></td><td><span className={styles.badge} data-status={flightStatus(f, bookings)}>{statusLabels[flightStatus(f, bookings)]}</span></td>
          </tr>)}</tbody>
        </table>
      </div> : <ul className={styles.list}>{visible.map(f => <li key={f.id}><button type="button" className={styles.listRow} aria-haspopup="dialog" onClick={e => openFlight(f, e.currentTarget)}>
        <strong><bdi>{f.flight_number}</bdi></strong><span><bdi dir="ltr">{f.departure} → {f.arrival}</bdi></span>
        <span>{dayLabel(scheduleDate(f.departure_at, timeZone), {day: "numeric", month: "short"})} · {time(f.departure_at)} – {time(f.arrival_at)}{scheduleDate(f.arrival_at, timeZone) !== scheduleDate(f.departure_at, timeZone) && <small className={styles.nextDay}>{ar ? "الوصول: " : "Arrival: "}{dayLabel(scheduleDate(f.arrival_at, timeZone), {day: "numeric", month: "short"})}</small>}</span>
        <span><bdi>{f.registration}</bdi></span><span className={styles.badge} data-status={flightStatus(f, bookings)}>{statusLabels[flightStatus(f, bookings)]}</span>
      </button></li>)}</ul>}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClose={() => {setSelected(null); trigger.current?.focus();}} onClick={e => {if (e.target === e.currentTarget) {const box = e.currentTarget.getBoundingClientRect(); if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.current?.close();}}}>
      {selected && <div className={styles.dialogBody}>
        <div className={styles.dialogHeading}><h2 id={titleId}>{ar ? "تفاصيل الرحلة" : "Flight details"} <bdi>{selected.flight_number}</bdi></h2><button type="button" className={styles.control} onClick={() => dialog.current?.close()}>{ar ? "إغلاق" : "Close"}</button></div>
        <p className={styles.route}><bdi dir="ltr">{selected.departure} → {selected.arrival}</bdi></p>
        <dl className={styles.details}>
          <div><dt>{ar ? "المغادرة" : "Departure"}</dt><dd><time dateTime={selected.departure_at}>{formatScheduledTime(selected.departure_at, locale, selected.display_timezone)}</time></dd></div>
          <div><dt>{ar ? "الوصول" : "Arrival"}</dt><dd><time dateTime={selected.arrival_at}>{formatScheduledTime(selected.arrival_at, locale, selected.display_timezone)}</time></dd></div>
          <div><dt>{ar ? "الطائرة" : "Aircraft"}</dt><dd><bdi>{selected.registration}</bdi></dd></div>
          <div><dt>{ar ? "الحالة" : "Status"}</dt><dd>{statusLabels[flightStatus(selected, bookings)]}</dd></div>
          <div><dt>{ar ? "المنطقة الزمنية" : "Time zone"}</dt><dd><bdi>{selected.display_timezone}</bdi></dd></div>
          <div><dt>{ar ? "المدة المخططة" : "Planned duration"}</dt><dd>{number(Math.round((Date.parse(selected.arrival_at) - Date.parse(selected.departure_at)) / 60000))} {ar ? "دقيقة" : "minutes"}</dd></div>
        </dl>
        <div className={styles.actions}>{own ? <>
          <Link className="button" href={`/pilot/bookings/${own.id}`}>{ar ? "عرض الحجز" : "View booking"}</Link>
          {own.status === "booked" && <form action={cancelScheduledBooking}><input type="hidden" name="bookingId" value={own.id}/><button className="button outline" type="submit">{ar ? "إلغاء الحجز" : "Cancel booking"}</button></form>}
        </> : selected.booked ? <p>{ar ? "هذه الرحلة محجوزة." : "This flight is booked."}</p> : <>
          <form action={bookScheduledFlight}><input type="hidden" name="scheduleId" value={selected.id}/><button className="button" disabled={bookings.length > 0} type="submit">{ar ? "احجز الرحلة" : "Book flight"}</button></form>
          {bookings.length > 0 && <p>{ar ? "لديك حجز نشط بالفعل. راجع حجوزاتك قبل اختيار رحلة أخرى." : "You already have an active booking. Review your bookings before choosing another flight."}</p>}
        </>}</div>
      </div>}
    </dialog>
  </div>;
}
