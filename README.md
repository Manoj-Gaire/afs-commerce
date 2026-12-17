# AFS Commerce

AFS Commerce is a professional e-commerce web application foundation built on the MERN stack. This repository currently contains the initial project setup (frontend + backend scaffolding) with a verified health-check connection between the client and API.

## Technology Stack

- **Frontend:** React.js (Vite), JavaScript, React Router, Axios, Lucide React, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB with Mongoose
- **Configuration:** dotenv, CORS

## Project Structure

```text
afs-commerce/
  frontend/    # React + Vite client
  backend/     # Express + MongoDB API
  README.md
  .gitignore
```

## Prerequisites

- Node.js 18+ (Node 20+ recommended)
- npm
- MongoDB running locally, or a MongoDB Atlas URI

## Installation

### 1. Install frontend dependencies

```bash
cd afs-commerce/frontend
npm install
```

### 2. Install backend dependencies

```bash
cd ../backend
npm install
```

### 3. Configure environment variables

Create the backend `.env` file from the example:

```bash
cd ../backend
copy .env.example .env
```

`backend/.env.example`:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/afs-commerce
CLIENT_URL=http://localhost:5173
```

Frontend environment (already provided as `frontend/.env` and `frontend/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
```

## Development Commands

Run frontend and backend in separate terminals.

### Backend (Terminal 1)

```bash
cd afs-commerce/backend
npm run dev
```

- API base: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

### Frontend (Terminal 2)

```bash
cd afs-commerce/frontend
npm run dev
```

- App: `http://localhost:5173`

## Scripts

### Frontend

- `npm run dev` - Start Vite dev server
- `npm run build` - Build production bundle
- `npm run preview` - Preview production build
- `npm run lint` - Run Oxlint

### Backend

- `npm run dev` - Start API with Nodemon
- `npm start` - Start API with Node

## Notes

- Product/catalog features are intentionally not implemented yet.
- The backend includes JSON parsing, CORS, and a `GET /api/health` endpoint.
- Ensure MongoDB is running before starting the backend (default URI uses local MongoDB).

