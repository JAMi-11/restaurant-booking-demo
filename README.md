# Nodi: restaurant booking and management demo

**Live demo:** https://nodi-kitchen.pages.dev

A restaurant website where guests pick their table, with a management area for staff.

> This is a concept demo, not a real business or client. All names, prices and data are made up. It was built with AI assistance.

![Screenshot](docs/screenshot.png)

## Features
- Menu with prices and sold-out state
- Online booking with table choice, date and time
- Change or cancel with a reference and phone number
- No double booking of the same table and time
- Management: today, floor plan, bookings, menu and opening hours

## Built with
Next.js (static export), React, TypeScript, Cloudflare Pages Functions and D1 (SQLite).

## Demo limits
No real email, SMS or payments. The management area has no password on purpose, so never enter real personal data.

## Run locally
```bash
npm install
npm run db
npm run build
npm run preview   # http://localhost:3002
npm test          # rule checks
```

## Credits
Images generated with ChatGPT.
