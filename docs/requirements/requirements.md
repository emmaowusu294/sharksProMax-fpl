# Product Requirements

## 1. Product Overview

The Sharks Pro Max is a private web application for managing a Fantasy Premier League (FPL) mini-league.

The application combines:

- FPL Gameweek results
- Gameweek entry payments
- Prize eligibility
- Prize calculation
- Prize payout tracking
- Player and administrator dashboards

The application does not attempt to replace the official Fantasy Premier League website.

The official FPL website remains the primary place for users to manage their FPL teams.

The Sharks Pro Max application focuses specifically on the private competition between its members.

---

# 2. Users

The application has two primary roles:

## Player

A player is a member of The Sharks Pro Max competition.

Players can:

- Create an account
- Log in and log out
- Link their FPL team
- View their profile
- View their Gameweek payment status
- Pay the Gameweek entry fee
- View Gameweek standings
- View their Gameweek scores
- View their prize eligibility
- View their previous prizes
- View their payment history

## Admin

An administrator manages the competition.

Admins can:

- View league members
- View payment statuses
- Manage Gameweeks
- Synchronize FPL data
- View Gameweek results
- Determine eligible players
- Review prize calculations
- Manage prize payouts
- View competition history

---

# 3. Registration

A new user provides:

- First name
- Last name
- Email address
- Password
- MoMo phone number
- FPL team name

The system validates the registration information.

The system then verifies the supplied FPL team name against the members of The Sharks Pro Max FPL league.

If a matching FPL team is found:

1. The FPL Entry ID is retrieved.
2. The FPL team is associated with the user's league membership.
3. The account is created successfully.

If the team cannot be verified, registration should not complete successfully.

---

# 4. Authentication

Users must authenticate before accessing protected functionality.

The system supports:

- Registration
- Login
- Logout
- Access tokens
- Refresh tokens
- Password change
- Password reset
- Role-based authorization

Players can only access functionality available to players.

Administrators can access administrative functionality.

---

# 5. Player Dashboard

After logging in, a player should see a dashboard containing relevant competition information.

The dashboard should show information such as:

- Player name
- FPL team name
- Current Gameweek
- Current Gameweek score
- Current Gameweek rank
- Payment status
- Prize eligibility
- Current prize, if applicable
- Competition position
- Recent Gameweek history

The dashboard should prioritize information relevant to The Sharks Pro Max rather than reproducing the complete FPL website.

---

# 6. Gameweek

The application displays the current and previous Gameweeks.

For a Gameweek, players should be able to see:

- Gameweek number
- Gameweek status
- Entry fee
- Payment status
- Prize pool
- Eligible players
- Gameweek scores
- Rankings
- Winners after finalization

---

# 7. Gameweek Payment

Each Gameweek requires a GH₵5 entry payment.

The player selects:

> Pay GH₵5

The application initializes a Paystack transaction.

The player completes the payment through Paystack.

After successful payment:

1. Paystack confirms the transaction.
2. The backend verifies/processes the payment.
3. The payment is recorded.
4. The player becomes eligible for the Gameweek prize.
5. The dashboard displays the updated payment status.

The system must not consider a player eligible based solely on the frontend payment result.

The backend must verify successful payment.

---

# 8. Payment Status

Players should be able to see their Gameweek payment status.

Possible states include:

- Pending
- Successful
- Failed
- Abandoned

A successful payment displays:

> Paid ✓

An unsuccessful payment displays the appropriate status and allows the player to retry where appropriate.

---

# 9. Gameweek Standings

The application displays the standings for the private competition.

Each player may have:

- Position
- Name
- FPL team name
- Gameweek points
- Payment status
- Prize eligibility

Unpaid players may still appear in the standings because their FPL score exists.

However, they must clearly be marked as:

> Not eligible

when the Gameweek prize is determined.

---

# 10. FPL Data Synchronization

The backend retrieves relevant information from the FPL API.

The application uses FPL data to obtain:

- League members
- FPL Entry IDs
- FPL team names
- Gameweek points
- Total points
- FPL rankings

The system stores only the data required for The Sharks Pro Max competition.

The application should not attempt to reproduce:

- Player transfers
- FPL team management
- Player selection
- FPL news
- Complete FPL statistics
- Other unrelated FPL functionality

Users continue using the official FPL website for managing their fantasy teams.

---

# 11. Gameweek Finalization

A Gameweek goes through a controlled lifecycle.

The general process is:

1. Gameweek opens.
2. Players make payments.
3. Gameweek closes.
4. FPL results become available.
5. The system synchronizes FPL results.
6. Eligible players are determined.
7. Eligible players are ranked.
8. Top three players are determined.
9. Prize amounts are calculated.
10. The Gameweek is finalized.
11. Prize payouts can be processed.

A finalized Gameweek cannot be modified through normal operations.

---

# 12. Winner Determination

Only players who successfully paid the Gameweek entry fee are eligible.

The system:

1. Retrieves Gameweek results.
2. Filters out players without successful payments.
3. Uses FPL ranking/tiebreaking information.
4. Selects the top three eligible players.
5. Calculates their prizes.

The system does not create its own tiebreaking mechanism.

---

# 13. Prize Display

After a Gameweek is finalized, the application displays:

- First place
- Second place
- Third place
- Prize amount for each position

Prize distribution:

| Position | Share |
| -------- | ----- |
| 1st      | 60%   |
| 2nd      | 30%   |
| 3rd      | 10%   |

The prize pool is determined from successful Gameweek entry payments.

---

# 14. Prize History

Players can view their historical prizes.

For each prize, the application should show:

- Season
- Gameweek
- Position
- Prize amount
- Payout status
- Payout date, when available

This allows players to track their winnings throughout the season.

---

# 15. Admin Dashboard

The admin dashboard provides competition management functionality.

The dashboard should provide an overview containing information such as:

- Number of members
- Current Gameweek
- Number of successful payments
- Number of unpaid players
- Current prize pool
- FPL synchronization status
- Recent Gameweek results
- Pending prize payouts

---

# 16. Admin Gameweek Management

Admins can:

- View Gameweeks
- Open Gameweeks
- Close Gameweeks
- Trigger FPL synchronization
- Review Gameweek results
- Finalize Gameweeks
- View prize calculations

The system should prevent invalid Gameweek state transitions.

---

# 17. Admin Payment Management

Admins can view:

- All Gameweek payments
- Successful payments
- Pending payments
- Failed payments
- Abandoned payments
- Paystack transaction references

Admins should not manually mark payments as successful without appropriate verification.

---

# 18. Admin Prize Management

Admins can:

- View calculated winners
- View prize amounts
- View payout status
- Initiate or manage prize payouts
- View completed payouts

The system must prevent duplicate prize payouts.

---

# 19. Competition History

The application preserves historical competition information.

Players should eventually be able to view:

- Previous Gameweeks
- Previous Gameweek scores
- Previous winners
- Previous prizes
- Payment history

Historical information must remain associated with the correct season.

---

# 20. Notifications

Notifications are not required for the initial MVP.

Potential future notifications include:

- Gameweek payment reminders
- Successful payment confirmation
- Gameweek result announcement
- Prize notification
- Prize payout confirmation

---

# 21. Future Features

The following features are outside the initial MVP but may be considered later:

- Push notifications
- Email notifications
- WhatsApp notifications
- Season-wide leaderboards
- Player statistics
- Historical analytics
- Competition records
- Head-to-head statistics
- Multiple league support
- Multiple payment methods
- Automated prize payouts
- Mobile application
