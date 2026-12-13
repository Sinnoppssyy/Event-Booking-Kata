@'
# EventPass â€” Event Ticket Booking System

A full-stack Event Ticket Booking System built with **FastAPI**, **SQLite/SQLAlchemy**, **React**, and **Tailwind CSS**. Users can register, authenticate via JWT, browse and filter upcoming events, book passes with real-time seat tracking, and cancel upcoming reservations. Admin users can create, edit, delete events, and add seat inventory.

---

## Tech Stack

- **Backend:** Python, FastAPI, SQLAlchemy, JWT (`python-jose` / `PyJWT`), Passlib/Bcrypt, Pytest
- **Frontend:** React, Vite, Tailwind CSS
- **Database:** SQLite (persistent file-based database)

---

## Local Setup & Run Instructions

### 1. Backend Setup
```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
