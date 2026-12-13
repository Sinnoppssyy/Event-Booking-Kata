import { useState, useEffect } from "react";
import { apiRequest } from "./api";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "", is_admin: false });
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState("events");
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [filters, setFilters] = useState({
    name: "",
    venue: "",
    category: "",
    start_date: "",
    end_date: "",
    min_price: "",
    max_price: "",
  });

  const [bookingEvent, setBookingEvent] = useState(null);
  const [ticketCount, setTicketCount] = useState(1);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState({
    event_code: "",
    name: "",
    venue: "",
    category: "concert",
    date_time: "",
    ticket_price: "",
    seats_available: "",
  });
  const [seatInputs, setSeatInputs] = useState({});

  const notify = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: "", text: "" }), 4000);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      if (authMode === "register") {
        await apiRequest("/auth/register", {
          method: "POST",
          body: JSON.stringify(authForm),
        });
        setAuthMode("login");
        notify("success", "Registration successful! Please log in.");
      } else {
        const res = await apiRequest("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: authForm.email, password: authForm.password }),
        });
        localStorage.setItem("token", res.access_token);
        localStorage.setItem("user", JSON.stringify(res.user));
        setToken(res.access_token);
        setUser(res.user);
      }
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
  };

  const fetchEvents = async (useSearch = false) => {
    try {
      if (!useSearch) {
        const data = await apiRequest("/events");
        setEvents(data);
        return;
      }
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== "") {
          if (k === "start_date" || k === "end_date") {
            params.append(k, new Date(v).toISOString());
          } else {
            params.append(k, v);
          }
        }
      });
      const qs = params.toString();
      const data = await apiRequest(qs ? `/events/search?${qs}` : "/events");
      setEvents(data);
    } catch (err) {
      notify("error", err.message);
    }
  };

  const fetchBookings = async () => {
    try {
      const data = await apiRequest("/bookings/me");
      setBookings(data);
    } catch (err) {
      notify("error", err.message);
    }
  };

  useEffect(() => {
    if (token) {
      fetchEvents();
      fetchBookings();
    }
  }, [token]);

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/events/${bookingEvent.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets: Number(ticketCount) }),
      });
      setBookingEvent(null);
      setTicketCount(1);
      notify("success", "Tickets booked successfully!");
      fetchEvents();
      fetchBookings();
    } catch (err) {
      notify("error", err.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: "POST" });
      notify("success", "Booking cancelled and seats restored.");
      fetchEvents();
      fetchBookings();
    } catch (err) {
      notify("error", err.message);
    }
  };

  const handleEventSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...eventForm,
        date_time: new Date(eventForm.date_time).toISOString(),
        ticket_price: Number(eventForm.ticket_price),
        seats_available: Number(eventForm.seats_available),
      };
      if (editingEvent) {
        await apiRequest(`/events/${editingEvent.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        notify("success", "Event updated.");
      } else {
        await apiRequest("/events", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notify("success", "Event created.");
      }
      setEditingEvent(null);
      setEventForm({
        event_code: "",
        name: "",
        venue: "",
        category: "concert",
        date_time: "",
        ticket_price: "",
        seats_available: "",
      });
      fetchEvents();
    } catch (err) {
      notify("error", err.message);
    }
  };

  const startEdit = (ev) => {
    setEditingEvent(ev);
    const localDt = new Date(ev.date_time).toISOString().slice(0, 16);
    setEventForm({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      date_time: localDt,
      ticket_price: ev.ticket_price,
      seats_available: ev.seats_available,
    });
  };

  const handleDeleteEvent = async (id) => {
    try {
      await apiRequest(`/events/${id}`, { method: "DELETE" });
      notify("success", "Event deleted.");
      fetchEvents();
    } catch (err) {
      notify("error", err.message);
    }
  };

  const handleAddSeats = async (id) => {
    const seats = Number(seatInputs[id] || 0);
    if (seats < 1) return;
    try {
      await apiRequest(`/events/${id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats }),
      });
      setSeatInputs({ ...seatInputs, [id]: "" });
      notify("success", `Added ${seats} seats.`);
      fetchEvents();
    } catch (err) {
      notify("error", err.message);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <h1 className="text-2xl font-bold text-indigo-400 mb-1">EventPass</h1>
          <p className="text-sm text-slate-400 mb-6">
            {authMode === "login" ? "Sign in to browse and book live events" : "Create your account"}
          </p>

          {banner.text && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm">
              {banner.text}
            </div>
          )}
          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === "register" && (
              <div>
                <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">Full Name</label>
                <input
                  required
                  type="text"
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">Email</label>
              <input
                required
                type="email"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">Password</label>
              <input
                required
                type="password"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 focus:outline-none focus:border-indigo-500"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </div>
            {authMode === "register" && (
              <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={authForm.is_admin}
                  onChange={(e) => setAuthForm({ ...authForm, is_admin: e.target.checked })}
                  className="rounded bg-slate-800 border-slate-700"
                />
                Register as Event Admin
              </label>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold transition"
            >
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <button
            onClick={() => {
              setAuthMode(authMode === "login" ? "register" : "login");
              setAuthError("");
            }}
            className="mt-5 w-full text-center text-sm text-indigo-400 hover:underline"
          >
            {authMode === "login" ? "Need an account? Register" : "Already have an account? Sign In"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <span className="text-xl font-bold text-indigo-400">EventPass</span>
            <nav className="flex gap-2">
              <button
                onClick={() => setTab("events")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                  tab === "events" ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                Upcoming Events
              </button>
              <button
                onClick={() => setTab("bookings")}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                  tab === "bookings" ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                My Bookings ({bookings.length})
              </button>
              {user?.is_admin && (
                <button
                  onClick={() => setTab("admin")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                    tab === "admin" ? "bg-amber-600 text-white" : "text-amber-300 hover:bg-slate-800"
                  }`}
                >
                  Admin Panel
                </button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">
              {user?.name} {user?.is_admin && <span className="text-amber-400 font-semibold">(Admin)</span>}
            </span>
            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {banner.text && (
          <div
            className={`mb-6 p-4 rounded-xl border text-sm ${
              banner.type === "error"
                ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
            }`}
          >
            {banner.text}
          </div>
        )}

        {tab === "events" && (
          <>
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 mb-8">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-4">
                Search & Filter Events
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  placeholder="Event name..."
                  className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  value={filters.name}
                  onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                />
                <input
                  placeholder="Venue..."
                  className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  value={filters.venue}
                  onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
                />
                <select
                  className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  value={filters.category}
                  onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                >
                  <option value="">All Categories</option>
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="Min ₹"
                    className="w-1/2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                    value={filters.min_price}
                    onChange={(e) => setFilters({ ...filters, min_price: e.target.value })}
                  />
                  <input
                    type="number"
                    placeholder="Max ₹"
                    className="w-1/2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                    value={filters.max_price}
                    onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
                  />
                </div>
                <input
                  type="datetime-local"
                  className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  value={filters.start_date}
                  onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
                />
                <input
                  type="datetime-local"
                  className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                  value={filters.end_date}
                  onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
                />
                <button
                  onClick={() => fetchEvents(true)}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold"
                >
                  Apply Filters
                </button>
                <button
                  onClick={() => {
                    setFilters({
                      name: "",
                      venue: "",
                      category: "",
                      start_date: "",
                      end_date: "",
                      min_price: "",
                      max_price: "",
                    });
                    fetchEvents(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm"
                >
                  Reset
                </button>
              </div>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((ev) => {
                const isPast = new Date(ev.date_time) <= new Date();
                const isSoldOut = ev.seats_available <= 0;
                const disabled = isPast || isSoldOut;

                return (
                  <div
                    key={ev.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-lg"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          {ev.event_code}
                        </span>
                        <span className="text-xs uppercase tracking-wider text-slate-400">{ev.category}</span>
                      </div>
                      <h3 className="text-lg font-bold text-white mb-1">{ev.name}</h3>
                      <p className="text-sm text-slate-400 mb-3">{ev.venue}</p>
                      <p className="text-xs text-slate-300 mb-4">
                        {new Date(ev.date_time).toLocaleString()}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-lg font-bold text-emerald-400">₹{ev.ticket_price}</div>
                        <div className="text-xs text-slate-400">
                          {isSoldOut ? "Sold Out" : `${ev.seats_available} seats left`}
                        </div>
                      </div>
                      <button
                        disabled={disabled}
                        onClick={() => {
                          setBookingEvent(ev);
                          setTicketCount(1);
                        }}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                          disabled
                            ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                            : "bg-indigo-600 hover:bg-indigo-500 text-white"
                        }`}
                      >
                        {isPast ? "Started" : isSoldOut ? "Sold Out" : "Book"}
                      </button>
                    </div>
                  </div>
                );
              })}
              {events.length === 0 && (
                <p className="text-slate-400 col-span-full text-center py-12">No matching events found.</p>
              )}
            </section>
          </>
        )}

        {tab === "bookings" && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold mb-4">My Bookings</h2>
            {bookings.map((b) => {
              const canCancel =
                b.status === "confirmed" && new Date(b.event.date_time) > new Date();

              return (
                <div
                  key={b.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-bold text-lg">{b.event.name}</h3>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                          b.status === "confirmed"
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                        }`}
                      >
                        {b.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-400">
                      {b.event.venue} • Event Date: {new Date(b.event.date_time).toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Tickets: <strong className="text-slate-200">{b.tickets}</strong> • Total Paid:{" "}
                      <strong className="text-emerald-400">₹{b.total_price}</strong> • Booked on:{" "}
                      {new Date(b.booked_at).toLocaleString()}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      onClick={() => handleCancelBooking(b.id)}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              );
            })}
            {bookings.length === 0 && (
              <p className="text-slate-400 text-center py-12">You have not booked any tickets yet.</p>
            )}
          </section>
        )}

        {tab === "admin" && user?.is_admin && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <form
              onSubmit={handleEventSave}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 h-fit"
            >
              <h2 className="text-lg font-bold text-amber-400">
                {editingEvent ? "Edit Event" : "Create New Event"}
              </h2>
              <input
                required
                placeholder="Unique Event Code (e.g. EVT-2026)"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.event_code}
                onChange={(e) => setEventForm({ ...eventForm, event_code: e.target.value })}
              />
              <input
                required
                placeholder="Event Name"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.name}
                onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
              />
              <input
                required
                placeholder="Venue"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.venue}
                onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
              />
              <select
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.category}
                onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
              <input
                required
                type="datetime-local"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.date_time}
                onChange={(e) => setEventForm({ ...eventForm, date_time: e.target.value })}
              />
              <input
                required
                type="number"
                step="0.01"
                min="0"
                placeholder="Ticket Price"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.ticket_price}
                onChange={(e) => setEventForm({ ...eventForm, ticket_price: e.target.value })}
              />
              <input
                required
                type="number"
                min="0"
                placeholder="Available Seats"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm"
                value={eventForm.seats_available}
                onChange={(e) => setEventForm({ ...eventForm, seats_available: e.target.value })}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 font-semibold text-sm"
                >
                  {editingEvent ? "Update Event" : "Add Event"}
                </button>
                {editingEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(null);
                      setEventForm({
                        event_code: "",
                        name: "",
                        venue: "",
                        category: "concert",
                        date_time: "",
                        ticket_price: "",
                        seats_available: "",
                      });
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-800 text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-lg font-bold">Manage Events & Seat Inventory</h2>
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-mono text-indigo-400">{ev.event_code}</div>
                    <h3 className="font-bold">{ev.name}</h3>
                    <p className="text-xs text-slate-400">
                      {ev.venue} • ₹{ev.ticket_price} • {ev.seats_available} seats available
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="+Seats"
                      className="w-20 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs"
                      value={seatInputs[ev.id] || ""}
                      onChange={(e) => setSeatInputs({ ...seatInputs, [ev.id]: e.target.value })}
                    />
                    <button
                      onClick={() => handleAddSeats(ev.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold"
                    >
                      Add Seats
                    </button>
                    <button
                      onClick={() => startEdit(ev)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {bookingEvent && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleBookSubmit}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full space-y-4"
          >
            <h3 className="text-lg font-bold">Book Tickets — {bookingEvent.name}</h3>
            <p className="text-xs text-slate-400">
              Price per ticket: ₹{bookingEvent.ticket_price} • Available: {bookingEvent.seats_available}
            </p>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Number of Tickets</label>
              <input
                type="number"
                min="1"
                max={bookingEvent.seats_available}
                required
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700"
                value={ticketCount}
                onChange={(e) => setTicketCount(e.target.value)}
              />
            </div>
            <div className="text-sm font-semibold text-emerald-400">
              Total Price: ₹{(bookingEvent.ticket_price * Number(ticketCount || 0)).toFixed(2)}
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm"
              >
                Confirm Booking
              </button>
              <button
                type="button"
                onClick={() => setBookingEvent(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

