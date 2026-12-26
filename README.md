# TOURGO

A responsive React + Vite frontend for Gondar hotel stays, local guide bookings, and staff dashboards, with English and Amharic UI support.

## Run locally

1. Install Node.js (20.19 or newer).
2. Copy `.env.example` to `.env`. It runs in browser-only demo mode by default. To connect a backend, set `VITE_DEMO_MODE=false` and set `VITE_API_BASE_URL` to its origin (for example, `http://localhost:3000`).
3. Run `npm install`, then `npm run dev`.
4. Open the local URL printed by Vite.

Use `npm run build` to create a production bundle in `dist/`.

In demo mode, tourist accounts and bookings are saved in this browser only; no API is required. Demo staff sign-in accepts a username containing `guide` or `admin`. For backend mode, the frontend calls the catalog endpoints `/api/hotels`, `/api/guides`, and `/api/attractions`; auth endpoints `/api/auth/tourist/login`, `/api/auth/tourist/signup`, and `/api/auth/login`; and the booking, guide, and admin endpoints described in the TOURGO requirements. The API should allow browser requests from the Vite origin (CORS).

Guide pricing is a single fee per tour; hotel payments remain separate and payable at the hotel. Use the language button in the header to switch between English and Amharic.

JWT access tokens are kept in browser local storage for this frontend prototype and attached as bearer tokens to API requests. Production deployments should use the backend's approved secure token/session strategy.

The landing and Fasil Ghebbi preview photos use [Fasilides Palace 01](https://commons.wikimedia.org/wiki/File:Fasilides_Palace_01.jpg) by Bernard Gagnon, licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
