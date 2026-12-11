# Eventora – Event Ticket Booking System

Eventora is a full-stack event ticket booking application where users can explore upcoming events, book tickets, and manage their bookings. Administrators can create, update, delete events, and add available seats.

## Features

### User Features
- User registration and login.
- JWT-based authentication.
- Browse upcoming events.
- Search events by name or category.
- Book tickets for available events.
- View personal bookings.
- Cancel bookings before the event starts.

### Admin Features
- Create new events.
- Update existing events.
- Delete events.
- Add seats to existing events.
- Role-based access control.

## Technology Stack

**Frontend**
- React
- Vite
- JavaScript
- CSS

**Backend**
- Python
- FastAPI
- SQLAlchemy
- SQLite
- JWT Authentication
- Pydantic

**Testing and Tools**
- Pytest
- Git and GitHub
- VS Code

## Project Structure

```text
event-ticket-booking/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── auth.py
│   │   ├── dependencies.py
│   │   └── database.py
│   └── tests/
├── frontend/
│   └── src/
├── prompts/
├── screenshots/
├── requirements.txt
└── README.md
```

## Installation and Setup

### Prerequisites
- Python 3.12+
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd event-ticket-booking
```

### 2. Backend Setup

Create and activate a virtual environment:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
pip install -r requirements.txt
```

Move into the backend directory:

```powershell
cd backend
```

Set the JWT secret key:

```powershell
$env:SECRET_KEY = python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Start the FastAPI server:

```powershell
uvicorn app.main:app --reload
```

Backend URL: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

### 3. Frontend Setup

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/events` | Get upcoming events |
| GET | `/api/events/search` | Search events |
| POST | `/api/events` | Create event (Admin) |
| PUT | `/api/events/{id}` | Update event (Admin) |
| DELETE | `/api/events/{id}` | Delete event (Admin) |
| POST | `/api/events/{id}/add-seats` | Add seats (Admin) |
| POST | `/api/events/{id}/book` | Book tickets |
| GET | `/api/bookings/me` | View personal bookings |
| POST | `/api/bookings/{id}/cancel` | Cancel a booking |

## Running Tests

From the project root:

```powershell
cd backend
$env:SECRET_KEY = python -c "import secrets; print(secrets.token_urlsafe(32))"
pytest -v
```

**Latest test result:** 43 tests passed.

## AI Usage

AI assistance was used during development for:
- Understanding requirements and planning application features.
- Discussing backend API design and implementation.
- Debugging errors and improving code.
- Developing frontend components and styling.
- Writing and reviewing test cases.
- Preparing project documentation.

AI tool used: ChatGPT.

The implementation was developed and tested through an iterative process. Suggestions were reviewed and tested during development.

## Screenshots

Application screenshots are maintained in the `screenshots/` directory.

## License

This project was developed as part of a software development assessment.
