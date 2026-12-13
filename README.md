cd C:\Users\parti\event-booking-kata

# EventPass — Full-Stack Event Ticket Booking System

**Live Application (Vercel):** https://event-booking-kata-seven.vercel.app/  
**Live Backend API Docs (Render):** https://event-booking-kata-ichr.onrender.com/docs  

> *Note: The backend runs on Render's free tier and may take ~30–40 seconds to wake up on the first request after 15 minutes of inactivity.*

EventPass is a full-stack **Event Ticket Booking System** built with **FastAPI**, **SQLite / SQLAlchemy**, **React**, and **Tailwind CSS**, developed using a strict **Test-Driven Development (TDD)** Red-Green-Refactor workflow.

---

## Core Features & Business Rules

- **Authentication & Role-Based Authorization:** JWT bearer authentication (`bcrypt` password hashing) separating **Pass Holders (Users)** and **Event Organizers (Admins)**.
- **Unique Event Codes:** Enforces unique `event_code` values on both creation and updates, rejecting duplicates with clear HTTP `400` errors.
- **Seat Inventory & Validation:** Rejects non-positive ticket counts or requests exceeding `seats_available` without mutating inventory.
- **Time-Aware Booking & Cancellation:**
  - Blocks bookings for events whose start date/time has already passed (`Book` button disabled on sold-out or started events).
  - Records an immutable `total_price` snapshot (`ticket_price × tickets`), booking timestamp, and status (`confirmed` / `cancelled`).
  - Allows only the booking owner to cancel before event start, restoring seats to `seats_available` and preventing double cancellation.
- **Multi-Filter Search:** Filter upcoming events by name, venue, category, date range, and price range.

---

## REST API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new User or Admin account |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and return a JWT token |
| `GET` | `/api/events` | Protected | List all upcoming events |
| `GET` | `/api/events/search` | Protected | Search events by name, venue, category, date, or price |
| `POST` | `/api/events` | Admin | Create a new event with unique event code validation |
| `PUT` | `/api/events/{id}` | Admin | Update existing event details |
| `DELETE` | `/api/events/{id}` | Admin | Delete an event |
| `POST` | `/api/events/{id}/book` | Protected | Book tickets and deduct from `seats_available` |
| `POST` | `/api/events/{id}/add-seats` | Admin | Increase `seats_available` for an event |
| `GET` | `/api/bookings/me` | Protected | List the authenticated user's booking history |
| `POST` | `/api/bookings/{id}/cancel` | Protected | Cancel a confirmed future booking and restore seats |

---

## Project Structure

```text
event-booking-kata/
├── backend/
│   ├── app/
│   │   ├── core/          # Security, JWT utilities, database session & config
│   │   ├── models/        # SQLAlchemy ORM models (User, Event, Booking)
│   │   ├── routers/       # FastAPI route handlers (auth, events, bookings)
│   │   ├── schemas/       # Pydantic request/response validation schemas
│   │   └── main.py        # FastAPI app entrypoint & CORS middleware
│   ├── tests/             # Pytest suite (test_auth.py, test_events.py, test_bookings.py)
│   ├── .python-version    # Pinned Python 3.13.7 for production wheel builds
│   └── requirements.txt   # Backend Python dependencies
├── frontend/
│   ├── src/
│   │   ├── api.js         # Fetch wrapper supporting VITE_API_URL
│   │   └── App.jsx        # React + Tailwind SPA (Auth, Box Office, Tickets, Admin Studio)
│   └── package.json       # Frontend Vite/React/Tailwind dependencies
├── prompts/               # Complete, unedited AI session transcripts
├── screenshots/           # Application UI and test report screenshots
└── README.md
