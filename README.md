# TOURGO

A responsive React + Vite frontend for Gondar hotel stays, local guide bookings, and staff dashboards, with English and Amharic UI support.

## Run locally

1. Install Node.js (20.19 or newer).
2. Copy `.env.example` to `.env`. It runs in browser-only demo mode by default. To connect a backend, set `VITE_DEMO_MODE=false` and set `VITE_API_BASE_URL` to its origin (for example, `http://localhost:3000`).
3. Run `npm install`, then `npm run dev`.
4. Open the local URL printed by Vite.

Use `npm run build` to create a production bundle in `dist/`.

In demo mode, tourist accounts, catalog entries, guide credentials, bookings, simulated payments, and SMS logs are saved in this browser only; no API is required. Tourist signup always creates a tourist account and sends the traveler to sign in before opening their bookings dashboard. Demo staff sign-in uses username `admin` and password `TourGo-Demo-Admin!` by default; set `VITE_DEMO_ADMIN_USERNAME` and `VITE_DEMO_ADMIN_PASSWORD` in `.env` to change them. Sign in as Admin to create a guide account, then use its generated username and password at Staff sign in. Client-side role checks and demo credentials are for local prototyping only and do not replace server-side authorization. For backend mode, the frontend calls the catalog endpoints `/api/hotels`, `/api/guides`, and `/api/attractions`; auth endpoints `/api/auth/tourist/login`, `/api/auth/tourist/signup`, and `/api/auth/login`; and the booking, guide, and admin endpoints described in the TOURGO requirements. The API should allow browser requests from the Vite origin (CORS).

Guide pricing is a single fee per tour; the simulated checkout charges for the guide and attraction entry per guest only. Hotel payments remain separate and payable at the hotel. The guide portal currently displays a Coming Soon page; its workflow remains available in the code for later reactivation. Use the language button in the header to switch between English and Amharic.

JWT access tokens are kept in browser local storage for this frontend prototype and attached as bearer tokens to API requests. Production deployments should use the backend's approved secure token/session strategy.

The landing and Fasil Ghebbi preview photos use [Fasilides Palace 01](https://commons.wikimedia.org/wiki/File:Fasilides_Palace_01.jpg) by Bernard Gagnon, licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The signup page uses [University of Gondar's entrance](https://commons.wikimedia.org/wiki/File:University_of_Gondar.JPG) by Javaman200, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
