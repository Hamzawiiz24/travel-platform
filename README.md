# Travel Planning and Booking Platform - Backend (Milestone 1)

## Setup
1. `cd backend` then `npm install`
2. Copy `.env.example` (repo root) to `backend/.env` and fill in the values (ask the team leader for MONGODB_URI and JWT_SECRET).
3. `npm run start:dev`
4. Open Swagger: http://localhost:3000/api/docs

## Logging in through Swagger
Call `POST /api/auth/login` - the httpOnly cookie is set automatically, and protected endpoints will work afterwards.
