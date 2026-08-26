
# Sharks Pro Max

Sharks Pro Max is a weekly Fantasy Premier League (FPL) competition platform built for managing gameweek entries, payments, participants, and competition activity in one place.

The platform replaces the previous manual entry and payment process with a centralized web experience where managers can enter a gameweek, pay their entry fee securely through Paystack, and view competition activity transparently.

## Status

**Production**

The application is currently deployed and being used for the Sharks Pro Max FPL competition.

**Live:** https://sharkspromax.vercel.app

---

## Overview

Sharks Pro Max was created to simplify the management of a recurring weekly FPL competition.

Previously, entries and payments were handled manually through the group. The platform now provides a dedicated website where participants can:

- Enter the current gameweek
- Submit their personal and FPL details
- Complete payment through Paystack
- Receive immediate payment verification feedback
- See the current participants
- View the amount collected for the gameweek
- Browse previous gameweeks
- View recent competition activity

The platform is designed around transparency, simplicity, and a fast user experience.

---

## Features

### Gameweek Management

- Automatically identifies the current gameweek
- Displays current gameweek information
- Browse previous and upcoming gameweeks
- Current gameweek is highlighted
- Automatically scrolls the gameweek preview to the current gameweek

### FPL Entries

Participants provide:

- Full name
- FPL team name
- Email address
- Ghanaian phone number

The current gameweek is automatically selected, so participants do not need to manually choose it.

### Payments

Payments are processed securely using Paystack.

The payment flow is:

1. Participant enters their details
2. Participant clicks **Pay**
3. Paystack checkout opens
4. Participant enters their payment information
5. For Mobile Money, the participant receives a USSD prompt
6. Participant enters their MoMo PIN
7. Paystack processes the transaction
8. Sharks Pro Max verifies the payment
9. The participant sees the payment status

The application does not store card or Mobile Money credentials.

### Payment Breakdown

The current entry pricing consists of:

- Entry fee: **GHS 5.00**
- Processing fee: **GHS 0.18**
- Total: **GHS 5.18**

Amounts are represented internally using minor currency units.

For example:

```text
GHS 5.00  -> 500
GHS 0.18  -> 18
GHS 5.18  -> 518


### Participants

The application displays successful participants for the current gameweek.

Participants can be searched and their FPL team names are displayed.

There is also an option to copy the current FPL team list.

### Transparency

The homepage provides visibility into:

* Who has entered the current gameweek
* Number of successful entries
* Total amount collected
* Recent successful entries

This allows participants to follow the competition without relying entirely on manual updates in the group.

### Recent Activity

Recent successful entries are displayed using relative timestamps such as:

```text
5s ago
2 mins ago
1 hour ago
3 hours ago
1 day ago
4 days ago
```

### Responsive Design

The application is designed for both desktop and mobile devices, with mobile navigation and responsive layouts.

---

# Tech Stack

## Frontend

* Next.js
* React
* TypeScript
* Tailwind CSS
* React Icons

## Backend

* ASP.NET Core
* C#
* Entity Framework Core

## Database

* PostgreSQL
* Neon

## Payments

* Paystack

## Deployment

### Frontend

* Vercel

### Backend

* Production API deployment

### Database

* Neon PostgreSQL

## Development Tools

* VS Code
* Git
* GitHub
* GitHub Student Developer Pack

---

# Architecture

The project follows a separated frontend/backend architecture.

```text
                    Sharks Pro Max
                          |
              +-----------+-----------+
              |                       |
          Frontend                 Backend
          Next.js                ASP.NET Core
              |                       |
              |                       |
              +---------- API --------+
                          |
                     PostgreSQL
                        Neon
                          |
                       Paystack
```

The frontend communicates with the backend through HTTP APIs.

The backend is responsible for:

* Business logic
* Payment initialization
* Payment verification
* Gameweek management
* Payment persistence
* Participant data

The frontend is responsible for:

* User interface
* Form handling
* Client-side validation
* Displaying gameweek information
* Displaying participants
* Payment flow initiation
* Responsive experience

---

# Project Structure

## Frontend

```text
frontend/
└── sharks-pro-max/
    ├── src/
    │   ├── app/
    │   │   ├── gameweeks/
    │   │   ├── participants/
    │   │   ├── payment/
    │   │   ├── info/
    │   │   └── page.tsx
    │   │
    │   ├── components/
    │   │   ├── gameweeks/
    │   │   ├── home/
    │   │   ├── layout/
    │   │   ├── participants/
    │   │   ├── payments/
    │   │   └── ui/
    │   │
    │   ├── context/
    │   │   └── GameweekContext.tsx
    │   │
    │   ├── lib/
    │   │   ├── api.ts
    │   │   ├── server-api.ts
    │   │   ├── types.ts
    │   │   └── utils.ts
    │   │
    │   └── ...
    │
    ├── public/
    ├── package.json
    └── ...
```

## Backend

```text
backend/
└── src/
    ├── SharksProMax.API/
    ├── SharksProMax.Application/
    ├── SharksProMax.Domain/
    └── SharksProMax.Infrastructure/
```

The backend is organized into separate layers to keep business logic, infrastructure, domain models, and API concerns separated.

---

# Frontend Pages

| Route              | Description                      |
| ------------------ | -------------------------------- |
| `/`                | Main Sharks Pro Max dashboard    |
| `/gameweeks`       | Browse all gameweeks             |
| `/gameweeks/[id]`  | View a specific gameweek         |
| `/participants`    | View current participants        |
| `/payment/success` | Payment verification result      |
| `/payment/failed`  | Failed payment result            |
| `/info`            | Information about Sharks Pro Max |

---

# Main Homepage

The homepage contains:

1. Current gameweek hero
2. Gameweek statistics
3. Current participants
4. Gameweek preview
5. Recent activity
6. Community/WhatsApp section

The current gameweek is loaded through `GameweekContext` and reused by components that need it.

This prevents unnecessary duplicate requests for the current gameweek.

---

# Payment Flow

```text
Participant
     |
     v
Enter details
     |
     v
Click "Pay"
     |
     v
Backend initializes Paystack transaction
     |
     v
Paystack Checkout
     |
     v
Customer completes payment
     |
     v
Paystack callback
     |
     v
Backend verifies transaction
     |
     v
Payment status updated
     |
     v
Frontend retrieves payment
     |
     v
Payment confirmation
```

---

# Currency Handling

All monetary values are stored and processed using minor currency units.

For Ghanaian Cedis:

```text
100 pesewas = GHS 1.00
```

Therefore:

```text
500  = GHS 5.00
18   = GHS 0.18
518  = GHS 5.18
```

The frontend uses utility functions such as:

```ts
formatCurrency()
toDisplayAmount()
```

to convert minor units into display values.

This avoids floating-point problems when handling money.

---

# Environment Variables

The frontend requires the backend API URL.

Example:

```env
NEXT_PUBLIC_API_URL=https://your-production-api-url
```

For local development:

```env
NEXT_PUBLIC_API_URL=https://localhost:7037
```

Do not commit `.env` files or secrets to GitHub.

---

# Local Development

## Prerequisites

Make sure you have installed:

* Node.js
* npm
* .NET SDK
* PostgreSQL access
* Git

---

## Clone the Repository

```bash
git clone <repository-url>
cd the-sharks-pro-max
```

---

# Frontend Setup

Navigate to the frontend:

```bash
cd frontend/sharks-pro-max
```

Install dependencies:

```bash
npm install
```

Create your environment file:

```env
NEXT_PUBLIC_API_URL=http://localhost:7037
```

Run the development server:

```bash
npm run dev
```

The frontend will be available at:

```text
http://localhost:3000
```

---

# Backend Setup

Navigate to the backend project:

```bash
cd backend
```

Restore dependencies:

```bash
dotnet restore
```

Apply database migrations:

```bash
dotnet ef database update
```

Run the API:

```bash
dotnet run
```

The API will be available on the configured ASP.NET Core development URL.

---

# API

The frontend communicates with the backend through endpoints including:

```text
GET    /api/gameweeks/current
GET    /api/gameweeks
GET    /api/gameweeks/summary

GET    /api/payments
GET    /api/payments/{reference}

POST   /api/payments
```

The backend handles payment initialization and verification with Paystack.

---

# Validation

The payment form validates:

### Name

Required.

### FPL Team Name

Required.

### Email

Required and must follow a valid email format.

### Ghanaian Phone Number

The current frontend validation accepts Ghanaian numbers in the local format:

```text
024XXXXXXX
025XXXXXXX
053XXXXXXX
```

---

# Error Handling

The frontend uses a centralized API error abstraction:

```ts
ApiError
```

API errors are converted into user-friendly messages instead of exposing raw server errors.

The application also provides:

* Loading states
* Skeleton components
* Empty states
* Error states
* Retry actions
* Payment pending states
* Payment failure states

---

# Performance

Performance was an important part of the production preparation.

The application was tested with Lighthouse and achieved a performance score of approximately:

```text
95 / 100
```

A clean Lighthouse run recorded approximately:

```text
FCP:          1.5s
LCP:          2.7s
TBT:          110ms
CLS:          0.014
Speed Index:  1.5s
```

The application also uses:

* Next.js optimization
* Shared gameweek context
* Parallel API requests where appropriate
* Responsive layouts
* Skeleton loading states
* Optimized client-side rendering

Production performance is significantly better than the original development experience.

---

# Payment Processing Fee

The current payment structure includes a processing fee displayed separately from the competition entry fee.

```text
Entry Fee       GHS 5.00
Processing Fee  GHS 0.18
-------------------------
Total           GHS 5.18
```

The frontend displays the breakdown to the participant before payment.

---

# SMS Notifications

SMS notifications were considered during development but are currently **not active**.

The application therefore does not currently rely on SMS for payment confirmation.

Payment confirmation is handled directly through the website and payment verification flow.

---

# Community

Sharks Pro Max also provides a WhatsApp community for participants to communicate and follow the competition.

The website contains a direct link to the Sharks Pro Max WhatsApp group.

---

# Security Considerations

The project follows several security principles:

* Payment credentials are handled by Paystack.
* Sensitive payment information is not stored by the frontend.
* Environment variables are used for configuration and secrets.
* Payment references are used for transaction identification.
* Backend payment verification is required before treating an entry as successful.
* Failed and pending payments are not counted as successful participants.

---

# Database

The production database is hosted on Neon PostgreSQL.

The main payment data includes information such as:

* Payment reference
* Customer details
* FPL team name
* Gameweek
* Amount
* Currency
* Payment status
* Payment timestamps

Production data should not be deleted or modified manually unless there is a clear operational reason.

---

# Deployment

## Frontend

The frontend is deployed through Vercel.

Production URL:

[https://sharkspromax.vercel.app](https://sharkspromax.vercel.app)

Deployment workflow:

```text
GitHub
   |
   v
Vercel
   |
   v
Production
```

Pushing changes to the configured production branch triggers a new deployment.

## Backend

The backend is deployed separately from the frontend.

The frontend communicates with the production backend through:

```env
NEXT_PUBLIC_API_URL
```

---

# Git Workflow

The repository uses Git for source control.

A typical workflow is:

```text
Create/change feature
       |
       v
Test locally
       |
       v
Commit
       |
       v
Push
       |
       v
Deploy
       |
       v
Verify production
```

Commit messages should describe the change clearly.

Examples:

```text
feat: add payment processing fee
fix: correct payment amount display
perf: optimize homepage data loading
feat: add relative activity timestamps
fix: center current gameweek preview
```

---

# Production Checklist

Before releasing major changes:

* [ ] Test payment initialization
* [ ] Test successful payment
* [ ] Test failed payment
* [ ] Test pending payment
* [ ] Verify Paystack callback
* [ ] Verify payment amount
* [ ] Verify processing fee
* [ ] Verify participant count
* [ ] Verify total collected amount
* [ ] Verify current gameweek
* [ ] Test mobile layout
* [ ] Test desktop layout
* [ ] Test navigation
* [ ] Check API errors
* [ ] Run production build
* [ ] Deploy
* [ ] Verify production deployment

---

# Future Improvements

Potential future features include:

* Automated SMS notifications
* Admin dashboard
* Authentication for administrators
* Competition leaderboard
* Winner management
* Prize distribution tracking
* More detailed payment analytics
* Automated gameweek management
* Push notifications
* Custom domain
* Advanced competition statistics

---

# Project Goals

The long-term goal of Sharks Pro Max is to provide a simple, transparent, and reliable platform for running the FPL competition.

The platform should make it easy for participants to:

```text
Enter
  ↓
Pay
  ↓
Get confirmed
  ↓
Compete
  ↓
Follow the competition
```

while making it easier for administrators to manage entries and payments.

---

# License

This project is private and proprietary.

Unauthorized copying, distribution, or reuse of the source code is not permitted without permission from the project owner.

---

## Sharks Pro Max

**Weekly Fantasy Premier League Competition**

Production: [https://sharkspromax.vercel.app](https://sharkspromax.vercel.app)

