export type ScheduledFlight = {
  id: string; flight_number: string; departure: string; arrival: string;
  departure_at: string; arrival_at: string; display_timezone: string;
  registration: string; booked: boolean;
};
export type ScheduleBooking = {id: string; scheduled_flight_id: string | null; status: string};
export type FlightStatus = "available" | "booked" | "mine";

export function scheduleDate(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {timeZone, year: "numeric", month: "2-digit", day: "2-digit"}).formatToParts(new Date(value));
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function addScheduleDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function scheduleWeek(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return addScheduleDays(date, -((day + 6) % 7));
}
export function flightStatus(flight: ScheduledFlight, bookings: ScheduleBooking[]): FlightStatus {
  return bookings.some(b => b.scheduled_flight_id === flight.id) ? "mine" : flight.booked ? "booked" : "available";
}
export function filterSchedule(flights: ScheduledFlight[], bookings: ScheduleBooking[], filters: {
  week: string; date: string; destination: string; aircraft: string; status: string; timeZone: string;
}) {
  const until = addScheduleDays(filters.week, 7);
  return flights.filter(f => {
    const day = scheduleDate(f.departure_at, filters.timeZone);
    return day >= filters.week && day < until && (!filters.date || day === filters.date)
      && (!filters.destination || f.arrival === filters.destination)
      && (!filters.aircraft || f.registration === filters.aircraft)
      && (!filters.status || flightStatus(f, bookings) === filters.status);
  }).sort((a, b) => Date.parse(a.departure_at) - Date.parse(b.departure_at) || a.flight_number.localeCompare(b.flight_number));
}
