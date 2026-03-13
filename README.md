# MediQueue India

MediQueue India is a full-stack web app that predicts hospital waiting times based on community-submitted crowd reports.

## Tech Stack
- **Frontend:** React + Vite
- **Backend:** Node.js + Express
- **Database:** SQLite

## Features
- Search hospitals by city/name/area
- Predicted waiting time for each hospital
- Crowd level indicator (Low / Medium / High)
- Authenticated crowd reporting
- Compare nearby hospitals by predicted wait times
- User login and admin dashboard
- Emergency hospital info list

## Seed Data
The app ships with sample hospitals from:
- Delhi
- Mumbai
- Bengaluru

Default users seeded:
- Admin: `admin` / `admin123`
- User: `user1` / `user123`

## Setup Instructions

### 1) Backend setup
```bash
cd backend
npm install
npm run seed
npm run dev
```
Backend runs on `http://localhost:4000`.

### 2) Frontend setup
Open a new terminal:
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## API Endpoints (high level)
- `POST /api/auth/login`
- `GET /api/hospitals`
- `GET /api/hospitals/:id`
- `POST /api/reports` (auth required)
- `GET /api/compare?city=Delhi`
- `GET /api/emergency`
- `GET /api/admin/stats` (admin only)

## Notes
- Crowd predictions are blended from baseline wait and recent community reports (last 6 hours).
- This project uses a simple demo auth model suitable for prototype use.
