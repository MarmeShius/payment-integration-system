# LMS Premium Payments Starter

This workspace contains a compact React + Node/Express starter for selling premium LMS programs with PayPal and Stripe.

## What is included

- React checkout UI with a premium course catalog
- PayPal order creation and capture flow
- Stripe Checkout session flow
- Premium access control based on purchased courses
- Environment templates for local setup

## Project structure

- `client`: Vite + React frontend
- `server`: Express API with payment endpoints and access logic

## Setup

1. Copy `server/.env.example` to `server/.env`
2. Copy `client/.env.example` to `client/.env`
3. Add sandbox credentials for PayPal and test keys for Stripe
4. Run `npm install --workspaces`
5. Run `npm run dev:server`
6. Run `npm run dev:client`

## API endpoints

- `GET /api/courses`: returns LMS courses and whether the current user can access each course
- `POST /api/payments/paypal/order`: creates a PayPal order for a premium course
- `POST /api/payments/paypal/capture`: captures the PayPal order and grants access
- `POST /api/payments/stripe/checkout-session`: creates a Stripe Checkout session
- `GET /api/access/:courseId`: checks premium access for a course

## Important note

The demo stores users and purchases in memory for clarity. In a production LMS, connect these flows to your database, user authentication, and payment webhooks before going live.
