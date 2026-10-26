import React, { useEffect, useState } from "react";
import { apiRequest } from "../api.js";

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Public booking UI: checks API availability first, then POSTs the selected guest/date/time details.
export function ReservationSection() {
  const today = localDateValue();
  const [date, setDate] = useState(today);
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState([]);
  const [selectedTime, setSelectedTime] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [reservation, setReservation] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let currentRequest = true;
    if (!date) {
      setSlots([]);
      setLoadingSlots(false);
      setAvailabilityError("Choose a date to check availability.");
      return () => {
        currentRequest = false;
      };
    }

    setLoadingSlots(true);
    setAvailabilityError("");
    setSelectedTime("");

    // Availability is recalculated by the backend when the reservation is submitted, too.
    apiRequest(
      `/api/reservations/availability?date=${encodeURIComponent(date)}&guests=${guests}`,
    )
      .then((availability) => {
        if (!currentRequest) return;
        setSlots(availability);
        setSelectedTime(
          availability.find((slot) => slot.available)?.time || "",
        );
      })
      .catch((error) => {
        if (!currentRequest) return;
        console.error("Could not load reservation availability.", error);
        setSlots([]);
        setAvailabilityError(
          "Availability could not be loaded. Check that the restaurant service is running, then try again.",
        );
      })
      .finally(() => {
        if (currentRequest) setLoadingSlots(false);
      });

    return () => {
      currentRequest = false;
    };
  }, [date, guests, refreshKey]);

  async function submitReservation(event) {
    event.preventDefault();
    setMessage("");
    setReservation(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    setSubmitting(true);
    setMessage("Sending reservation request...");
    try {
      // The API persists the reservation and returns the canonical time used by the confirmation.
      const createdReservation = await apiRequest("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          date,
          guests,
          time: selectedTime,
        }),
      });
      setReservation(createdReservation);
      setMessage(
        `Thanks, ${createdReservation.name.split(" ")[0]}. Your table request for ${createdReservation.guests} on ${createdReservation.date} at ${createdReservation.time} has been received.`,
      );
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setMessage(
        error.message || "Your reservation request could not be sent. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function updateDate(value) {
    setDate(value);
    setSelectedTime("");
    setReservation(null);
    setMessage("");
  }

  function updateGuests(value) {
    setGuests(value);
    setSelectedTime("");
    setReservation(null);
    setMessage("");
  }

  const calendarLink = reservation
    ? (() => {
        const [hourText, minuteText, period] = reservation.time
          .match(/(\d+):(\d+) (am|pm)/i)
          .slice(1);
        const hour = (Number(hourText) % 12) + (period.toLowerCase() === "pm" ? 12 : 0);
        const start = new Date(`${reservation.date}T00:00:00`);
        start.setHours(hour, Number(minuteText));
        const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
        const calendarDate = (value) =>
          value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
        const params = new URLSearchParams({
          action: "TEMPLATE",
          text: "Dinner at Sorrel",
          dates: `${calendarDate(start)}/${calendarDate(end)}`,
          details: `Table for ${reservation.guests}`,
          location: "14 Orchard Lane",
        });
        return `https://calendar.google.com/calendar/render?${params}`;
      })()
    : "";

  // Confirmation and availability feedback stay local; only the reservation API writes booking data.
  return (
    <section className="sec" id="reserve">
      <div className="wrap">
        <h2>Reserve a table</h2>
        <form onSubmit={submitReservation}>
          <label>
            Name
            <input name="name" required minLength={2} autoComplete="name" />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
            />
          </label>
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              min={today}
              value={date}
              onChange={(event) => updateDate(event.target.value)}
            />
          </label>
          <label>
            Guests
            <select
              name="guests"
              value={guests}
              onChange={(event) => updateGuests(Number(event.target.value))}
            >
              {[2, 3, 4, 5, 6, 7, 8].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="full slots">
            <legend>Time (availability updates with date and party size)</legend>
            <div id="slots">
              {loadingSlots ? (
                <p role="status">Checking availability…</p>
              ) : availabilityError ? (
                <>
                  <p role="alert">{availabilityError}</p>
                  <button
                    className="chip"
                    type="button"
                    onClick={() => setRefreshKey((key) => key + 1)}
                  >
                    Try again
                  </button>
                </>
              ) : slots.some((slot) => slot.available) ? (
                slots.map((slot) => (
                  <button
                    className="chip"
                    type="button"
                    key={slot.time}
                    disabled={!slot.available}
                    title={slot.available ? undefined : "Fully booked"}
                    aria-pressed={selectedTime === slot.time}
                    onClick={() => {
                      setSelectedTime(slot.time);
                      setReservation(null);
                      setMessage("");
                    }}
                  >
                    {slot.time}
                  </button>
                ))
              ) : (
                <p>No tables are available for this date and party size.</p>
              )}
            </div>
          </fieldset>
          <button type="submit" disabled={!selectedTime || submitting}>
            {submitting ? "Sending…" : "Request a table"}
          </button>
          <p id="ok" className="reservation-message" role="status">
            {message}
            {reservation && (
              <>
                {" "}
                <a
                  className="cal"
                  href={calendarLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Add to Google Calendar
                </a>
              </>
            )}
          </p>
        </form>
      </div>
    </section>
  );
}
