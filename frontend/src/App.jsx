import { useState, useEffect, useMemo } from "react";
import { apiRequest } from "./api";

const CATEGORY_META = {
  concert: {
    label: "Concert",
    badge: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
    banner: "from-fuchsia-600/30 via-purple-600/20 to-slate-900",
    accent: "text-fuchsia-400",
    icon: "🎵",
  },
  conference: {
    label: "Conference",
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    banner: "from-sky-600/30 via-indigo-600/20 to-slate-900",
    accent: "text-sky-400",
    icon: "🎙️",
  },
  sports: {
    label: "Sports",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    banner: "from-emerald-600/30 via-teal-600/20 to-slate-900",
    accent: "text-emerald-400",
    icon: "🏆",
  },
  theatre: {
    label: "Theatre",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    banner: "from-amber-600/30 via-orange-600/20 to-slate-900",
    accent: "text-amber-400",
    icon: "🎭",
  },
};

const getCat = (cat) =>
  CATEGORY_META[cat?.toLowerCase()] || {
    label: cat || "Event",
    badge: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    banner: "from-indigo-600/30 via-slate-800 to-slate-900",
    accent: "text-indigo-400",
    icon: "🎟️",
  };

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
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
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
        notify("success", "Account created! Sign in to grab your passes.");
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

  const fetchEvents = async (overrideFilters = null) => {
    try {
      const activeFilters = overrideFilters || filters;
      const params = new URLSearchParams();
      Object.entries(activeFilters).forEach(([k, v]) => {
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

  const handleCategoryPill = (categoryValue) => {
    const updated = { ...filters, category: categoryValue };
    setFilters(updated);
    fetchEvents(updated);
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/events/${bookingEvent.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets: Number(ticketCount) }),
      });
      setBookingEvent(null);
      setTicketCount(1);
      notify("success", "Tickets reserved! View your digital stub in My Bookings.");
      fetchEvents();
      fetchBookings();
    } catch (err) {
      notify("error", err.message);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: "POST" });
      notify("success", "Booking cancelled and seats returned to inventory.");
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
        notify("success", "Event details updated.");
      } else {
        await apiRequest("/events", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notify("success", "New event published.");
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
      notify("success", "Event removed.");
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
      notify("success", `Added ${seats} seats to inventory.`);
      fetchEvents();
    } catch (err) {
      notify("error", err.message);
    }
  };

  const stats = useMemo(() => {
    const totalSeats = events.reduce((acc, ev) => acc + (ev.seats_available || 0), 0);
    const activeBookings = bookings.filter((b) => b.status === "confirmed").length;
    const minPrice =
      events.length > 0 ? Math.min(...events.map((e) => Number(e.ticket_price || 0))) : 0;
    return { totalSeats, activeBookings, minPrice };
  }, [events, bookings]);

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-fuchsia-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-4">
            <span>🎟️</span> Live Event Ticketing
          </div>
          <h1 className="text-3xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent mb-1">
            EventPass
          </h1>
          <p className="text-sm text-slate-400 mb-6">
            {authMode === "login"
              ? "Sign in to discover concerts, sports, conferences & theatre"
              : "Create your pass holder or organizer account"}
          </p>

          {banner.text && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm">
              {banner.text}
            </div>
          )}
          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-sm">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === "register" && (
              <div>
                <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  placeholder="Partik Pratihar"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 focus:outline-none focus:border-indigo-500 transition"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
                Email Address
              </label>
              <input
                required
                type="email"
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 focus:outline-none focus:border-indigo-500 transition"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
                Password
              </label>
              <input
                required
                type="password"
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/80 border border-slate-700 focus:outline-none focus:border-indigo-500 transition"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </div>
            {authMode === "register" && (
              <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={authForm.is_admin}
                  onChange={(e) => setAuthForm({ ...authForm, is_admin: e.target.checked })}
                  className="w-4 h-4 rounded bg-slate-800 border-slate-700 accent-indigo-500"
                />
                Register as Event Admin (Organizer)
              </label>
            )}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 font-semibold shadow-lg shadow-indigo-600/25 transition cursor-pointer"
            >
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <button
            onClick={() => {
              setAuthMode(authMode === "login" ? "register" : "login");
              setAuthError("");
            }}
            className="mt-6 w-full text-center text-sm text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
          >
            {authMode === "login" ? "New to EventPass? Create an account" : "Already have an account? Sign In"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-900/75 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setTab("events")}
              className="flex items-center gap-2 text-xl font-extrabold bg-gradient-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-transparent cursor-pointer"
            >
              <span>🎟️</span> EventPass
            </button>
            <nav className="flex gap-1.5 bg-slate-950/60 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setTab("events")}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  tab === "events"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Explore Events
              </button>
              <button
                onClick={() => setTab("bookings")}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer flex items-center gap-2 ${
                  tab === "bookings"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                My Tickets
                <span className="text-xs px-1.5 py-0.2 rounded-full bg-slate-800 text-indigo-300">
                  {stats.activeBookings}
                </span>
              </button>
              {user?.is_admin && (
                <button
                  onClick={() => setTab("admin")}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                    tab === "admin"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "text-amber-300/90 hover:text-amber-200"
                  }`}
                >
                  Admin Studio
                </button>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/80 border border-slate-700/80">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-slate-200 font-medium">{user?.name}</span>
              {user?.is_admin && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                  ADMIN
                </span>
              )}
            </div>
            <button
              onClick={logout}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {banner.text && (
          <div
            className={`mb-6 p-4 rounded-2xl border text-sm flex items-center justify-between ${
              banner.type === "error"
                ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
            }`}
          >
            <span>{banner.text}</span>
            <button
              onClick={() => setBanner({ type: "", text: "" })}
              className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {tab === "events" && (
          <>
            {/* Hero Spotlight Banner */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950/60 border border-indigo-500/20 p-6 sm:p-8 mb-8 shadow-2xl">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                  <span className="inline-block text-xs font-semibold uppercase tracking-widest text-indigo-300 mb-2">
                    Live Box Office
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                    Unforgettable Live Experiences, Instant Passes.
                  </h1>
                  <p className="text-sm text-slate-300 max-w-xl">
                    Browse upcoming concerts, tech conferences, championship sports, and theatre shows with real-time seat availability.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 shrink-0">
                  <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-2xl p-3.5 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-white">{events.length}</div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">Events</div>
                  </div>
                  <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-2xl p-3.5 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-emerald-400">
                      {stats.totalSeats}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">Seats Open</div>
                  </div>
                  <div className="bg-slate-950/60 backdrop-blur border border-slate-800 rounded-2xl p-3.5 text-center">
                    <div className="text-xl sm:text-2xl font-extrabold text-fuchsia-400">
                      {"\u20B9"}
                      {stats.minPrice}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">Starting At</div>
                  </div>
                </div>
              </div>

              {/* Quick Category Pills */}
              <div className="flex flex-wrap items-center gap-2 mt-6 pt-6 border-t border-white/10">
                <button
                  onClick={() => handleCategoryPill("")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    filters.category === ""
                      ? "bg-white text-slate-950"
                      : "bg-slate-900/80 text-slate-300 hover:bg-slate-800 border border-slate-700"
                  }`}
                >
                  All Shows
                </button>
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <button
                    key={key}
                    onClick={() => handleCategoryPill(key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                      filters.category === key
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "bg-slate-900/80 text-slate-300 hover:bg-slate-800 border border-slate-700"
                    }`}
                  >
                    <span>{meta.icon}</span>
                    {meta.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Search & Filter Bar */}
            <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 mb-8">
              <div className="flex flex-wrap gap-3">
                <input
                  placeholder="Search by event name..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-sm focus:outline-none focus:border-indigo-500"
                  value={filters.name}
                  onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                />
                <input
                  placeholder="Filter by venue..."
                  className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-sm focus:outline-none focus:border-indigo-500"
                  value={filters.venue}
                  onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
                />
                <button
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
                >
                  {showAdvancedFilters ? "Hide Price & Dates" : "Price & Dates ▾"}
                </button>
                <button
                  onClick={() => fetchEvents()}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold transition cursor-pointer"
                >
                  Search
                </button>
                <button
                  onClick={() => {
                    const cleared = {
                      name: "",
                      venue: "",
                      category: "",
                      start_date: "",
                      end_date: "",
                      min_price: "",
                      max_price: "",
                    };
                    setFilters(cleared);
                    fetchEvents(cleared);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm text-slate-300 cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {showAdvancedFilters && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3 pt-3 border-t border-slate-800">
                  <input
                    type="number"
                    placeholder={"Min Price (\u20B9)"}
                    className="px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-sm"
                    value={filters.min_price}
                    onChange={(e) => setFilters({ ...filters, min_price: e.target.value })}
                  />
                  <input
                    type="number"
                    placeholder={"Max Price (\u20B9)"}
                    className="px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-sm"
                    value={filters.max_price}
                    onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
                  />
                  <input
                    type="datetime-local"
                    className="px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-sm text-slate-300"
                    value={filters.start_date}
                    onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
                  />
                  <input
                    type="datetime-local"
                    className="px-3.5 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-sm text-slate-300"
                    value={filters.end_date}
                    onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
                  />
                </div>
              )}
            </section>

            {/* Event Cards Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((ev) => {
                const isPast = new Date(ev.date_time) <= new Date();
                const isSoldOut = ev.seats_available <= 0;
                const isLowSeats = !isSoldOut && ev.seats_available <= 10;
                const disabled = isPast || isSoldOut;
                const cat = getCat(ev.category);
                const eventDate = new Date(ev.date_time);

                return (
                  <div
                    key={ev.id}
                    className="group bg-slate-900 border border-slate-800 hover:border-indigo-500/40 rounded-3xl overflow-hidden flex flex-col justify-between shadow-lg hover:shadow-indigo-500/10 transition-all duration-300 hover:-translate-y-1"
                  >
                    <div>
                      {/* Category Visual Header */}
                      <div className={`bg-gradient-to-br ${cat.banner} p-5 border-b border-slate-800/80`}>
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-950/60 text-slate-200 border border-white/10">
                            {ev.event_code}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${cat.badge}`}
                          >
                            {cat.icon} {cat.label}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold text-white group-hover:text-indigo-200 transition line-clamp-1">
                          {ev.name}
                        </h3>
                        <p className="text-sm text-slate-300 mt-1 flex items-center gap-1.5">
                          <span>📍</span> {ev.venue}
                        </p>
                      </div>

                      {/* Date & Availability Body */}
                      <div className="p-5 space-y-3">
                        <div className="flex items-center gap-2 text-xs text-slate-300 bg-slate-800/60 px-3 py-2 rounded-xl">
                          <span>🗓️</span>
                          <span>
                            {eventDate.toLocaleDateString(undefined, {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}{" "}
                            •{" "}
                            {eventDate.toLocaleTimeString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-400">Availability</span>
                            <span
                              className={`font-semibold ${
                                isSoldOut
                                  ? "text-rose-400"
                                  : isLowSeats
                                  ? "text-amber-400"
                                  : "text-emerald-400"
                              }`}
                            >
                              {isSoldOut
                                ? "Sold Out"
                                : isLowSeats
                                ? `Hurry! Only ${ev.seats_available} left`
                                : `${ev.seats_available} seats available`}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isSoldOut
                                  ? "bg-rose-500 w-0"
                                  : isLowSeats
                                  ? "bg-amber-400 w-1/4"
                                  : "bg-emerald-400 w-3/4"
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="px-5 py-4 bg-slate-950/40 border-t border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          Ticket Price
                        </span>
                        <span className="text-xl font-extrabold text-white">
                          {"\u20B9"}
                          {ev.ticket_price}
                        </span>
                      </div>
                      <button
                        disabled={disabled}
                        onClick={() => {
                          setBookingEvent(ev);
                          setTicketCount(1);
                        }}
                        className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition ${
                          disabled
                            ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                            : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 cursor-pointer"
                        }`}
                      >
                        {isPast ? "Event Started" : isSoldOut ? "Sold Out" : "Book Pass"}
                      </button>
                    </div>
                  </div>
                );
              })}

              {events.length === 0 && (
                <div className="col-span-full bg-slate-900/60 border border-dashed border-slate-800 rounded-3xl p-12 text-center">
                  <div className="text-4xl mb-3">🎪</div>
                  <h3 className="text-lg font-bold text-slate-200 mb-1">No events match your view</h3>
                  <p className="text-sm text-slate-400 mb-4">
                    Try resetting your search filters{user?.is_admin ? " or publish a new event in Admin Studio." : "."}
                  </p>
                  {user?.is_admin && (
                    <button
                      onClick={() => setTab("admin")}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-semibold text-white cursor-pointer"
                    >
                      + Create Event in Admin Studio
                    </button>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {tab === "bookings" && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-extrabold">My Digital Passes</h2>
                <p className="text-sm text-slate-400">
                  Manage your confirmed reservations and download or cancel upcoming passes.
                </p>
              </div>
            </div>

            {bookings.map((b) => {
              const canCancel =
                b.status === "confirmed" && new Date(b.event.date_time) > new Date();
              const cat = getCat(b.event.category);

              return (
                <div
                  key={b.id}
                  className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden flex flex-col md:flex-row shadow-lg"
                >
                  {/* Main Ticket Body */}
                  <div className="flex-1 p-6">
                    <div className="flex flex-wrap items-center gap-2.5 mb-2">
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${cat.badge}`}>
                        {cat.icon} {cat.label}
                      </span>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                          b.status === "confirmed"
                            ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                        }`}
                      >
                        {b.status.toUpperCase()}
                      </span>
                      <span className="text-xs font-mono text-slate-500">BOOKING #{b.id}</span>
                    </div>

                    <h3 className="font-extrabold text-xl text-white mb-1">{b.event.name}</h3>
                    <p className="text-sm text-slate-400 mb-4">
                      📍 {b.event.venue} • 🗓️ {new Date(b.event.date_time).toLocaleString()}
                    </p>

                    <div className="flex flex-wrap gap-6 text-xs text-slate-400 pt-3 border-t border-slate-800/80">
                      <div>
                        <span className="block text-slate-500 uppercase">Admit</span>
                        <strong className="text-sm text-slate-200">
                          {b.tickets} {b.tickets === 1 ? "Guest" : "Guests"}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-slate-500 uppercase">Total Paid</span>
                        <strong className="text-sm text-emerald-400">
                          {"\u20B9"}
                          {b.total_price}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-slate-500 uppercase">Booked On</span>
                        <span className="text-slate-300">{new Date(b.booked_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Perforated Stub */}
                  <div className="md:w-56 bg-slate-950/60 border-t md:border-t-0 md:border-l border-dashed border-slate-700 p-6 flex flex-col items-center justify-center text-center gap-3">
                    <div className="text-xs font-mono tracking-widest text-slate-400">
                      PASS-{String(b.id).padStart(4, "0")}
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-indigo-300 tracking-widest">
                      |||| || ||| ||||
                    </div>
                    {canCancel ? (
                      <button
                        onClick={() => handleCancelBooking(b.id)}
                        className="w-full py-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-xs font-semibold text-white transition cursor-pointer"
                      >
                        Cancel Booking
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        {b.status === "cancelled" ? "Seats Returned" : "Event Started"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {bookings.length === 0 && (
              <div className="bg-slate-900/60 border border-dashed border-slate-800 rounded-3xl p-12 text-center">
                <div className="text-4xl mb-3">🎫</div>
                <h3 className="text-lg font-bold text-slate-200 mb-1">No passes booked yet</h3>
                <p className="text-sm text-slate-400 mb-4">
                  Explore upcoming events and reserve your seats in seconds.
                </p>
                <button
                  onClick={() => setTab("events")}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white cursor-pointer"
                >
                  Browse Events
                </button>
              </div>
            )}
          </section>
        )}

        {tab === "admin" && user?.is_admin && (
          <div className="space-y-8">
            {/* Admin Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="text-xs uppercase tracking-wider text-slate-400">Published Events</div>
                <div className="text-2xl font-extrabold text-white mt-1">{events.length}</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="text-xs uppercase tracking-wider text-slate-400">Total Remaining Seats</div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-1">{stats.totalSeats}</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="text-xs uppercase tracking-wider text-slate-400">Organizer Role</div>
                <div className="text-2xl font-extrabold text-amber-400 mt-1">Verified Admin</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <form
                onSubmit={handleEventSave}
                className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 h-fit shadow-xl"
              >
                <h2 className="text-lg font-bold text-amber-400">
                  {editingEvent ? "✏️ Edit Event" : "✨ Create New Event"}
                </h2>
                <input
                  required
                  placeholder="Unique Event Code (e.g. VIZ-2026)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                  value={eventForm.event_code}
                  onChange={(e) => setEventForm({ ...eventForm, event_code: e.target.value })}
                />
                <input
                  required
                  placeholder="Event Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                  value={eventForm.name}
                  onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                />
                <input
                  required
                  placeholder="Venue"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                  value={eventForm.venue}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                />
                <select
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                  value={eventForm.category}
                  onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                >
                  <option value="concert">🎵 Concert</option>
                  <option value="conference">🎙️ Conference</option>
                  <option value="sports">🏆 Sports</option>
                  <option value="theatre">🎭 Theatre</option>
                </select>
                <input
                  required
                  type="datetime-local"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                  value={eventForm.date_time}
                  onChange={(e) => setEventForm({ ...eventForm, date_time: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={"Price (\u20B9)"}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                    value={eventForm.ticket_price}
                    onChange={(e) => setEventForm({ ...eventForm, ticket_price: e.target.value })}
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    placeholder="Seats"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                    value={eventForm.seats_available}
                    onChange={(e) => setEventForm({ ...eventForm, seats_available: e.target.value })}
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 font-semibold text-sm text-white transition cursor-pointer"
                  >
                    {editingEvent ? "Save Changes" : "Publish Event"}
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
                      className="px-3.5 py-2.5 rounded-xl bg-slate-800 text-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-2 space-y-4">
                <h2 className="text-lg font-bold">Manage Events & Seat Inventory</h2>
                {events.map((ev) => {
                  const cat = getCat(ev.category);
                  return (
                    <div
                      key={ev.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono text-indigo-400">{ev.event_code}</span>
                          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${cat.badge}`}>
                            {cat.label}
                          </span>
                        </div>
                        <h3 className="font-bold text-white">{ev.name}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {ev.venue} • {"\u20B9"}
                          {ev.ticket_price} •{" "}
                          <strong className="text-emerald-400">{ev.seats_available} seats</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          placeholder="+Seats"
                          className="w-20 px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs"
                          value={seatInputs[ev.id] || ""}
                          onChange={(e) => setSeatInputs({ ...seatInputs, [ev.id]: e.target.value })}
                        />
                        <button
                          onClick={() => handleAddSeats(ev.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold cursor-pointer"
                        >
                          Add Seats
                        </button>
                        <button
                          onClick={() => startEdit(ev)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteEvent(ev.id)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Interactive Ticket Checkout Modal */}
      {bookingEvent && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleBookSubmit}
            className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl"
          >
            <div>
              <span className="text-xs font-mono text-indigo-400">{bookingEvent.event_code}</span>
              <h3 className="text-xl font-extrabold text-white mt-0.5">{bookingEvent.name}</h3>
              <p className="text-xs text-slate-400 mt-1">
                📍 {bookingEvent.venue} • {bookingEvent.seats_available} seats available
              </p>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-2">
                Quick Select Passes
              </label>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {[1, 2, 4, 6].map((num) => {
                  const unavailable = num > bookingEvent.seats_available;
                  return (
                    <button
                      type="button"
                      key={num}
                      disabled={unavailable}
                      onClick={() => setTicketCount(num)}
                      className={`py-2 rounded-xl text-sm font-bold border transition ${
                        unavailable
                          ? "bg-slate-800/40 border-slate-800 text-slate-600 cursor-not-allowed"
                          : Number(ticketCount) === num
                          ? "bg-indigo-600 border-indigo-500 text-white"
                          : "bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500 cursor-pointer"
                      }`}
                    >
                      {num} {num === 1 ? "Pass" : "Passes"}
                    </button>
                  );
                })}
              </div>

              <input
                type="number"
                min="1"
                max={bookingEvent.seats_available}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm"
                value={ticketCount}
                onChange={(e) => setTicketCount(e.target.value)}
              />
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">
                  {"\u20B9"}
                  {bookingEvent.ticket_price} × {Number(ticketCount || 0)} tickets
                </div>
                <div className="text-xs text-emerald-400 mt-0.5">Instant digital confirmation</div>
              </div>
              <div className="text-2xl font-extrabold text-emerald-400">
                {"\u20B9"}
                {(bookingEvent.ticket_price * Number(ticketCount || 0)).toFixed(2)}
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 font-semibold text-sm text-white shadow-lg shadow-indigo-600/25 cursor-pointer"
              >
                Confirm & Reserve
              </button>
              <button
                type="button"
                onClick={() => setBookingEvent(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer"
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
