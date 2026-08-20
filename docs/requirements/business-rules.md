# Business Rules

## 1. League

- The application currently supports one FPL mini-league.
- League name: The Sharks Pro Max.
- FPL League ID: 1289160.
- The FPL league is the source of truth for FPL membership and scoring data.

## 2. Season

- The competition is organized by FPL season.
- Each season contains Gameweeks 1–38.
- Season data must be isolated from other seasons.
- Historical Gameweek, payment, result, and prize data must be preserved.

## 3. User Registration

A user must provide:

- First name
- Last name
- Email address
- Password
- MoMo phone number
- FPL team name

ASP.NET Core Identity is responsible for authentication-related functionality.

The user's FPL Entry ID is not provided during registration.

The system obtains the FPL Entry ID by matching the user's supplied FPL team name against the members of The Sharks Pro Max FPL league.

The FPL Entry ID is stored internally after successful verification.

## 4. League Membership

- A registered user can have only one membership in The Sharks Pro Max.
- A user must have a verified FPL team associated with their membership.
- A user's FPL team information is associated with their league membership rather than their authentication identity.

## 5. Gameweeks

- Each season contains Gameweeks 1–38.
- Each Gameweek has an entry fee of GH₵5.
- A Gameweek has a defined lifecycle.
- A Gameweek must not be modified after it has been finalized.

### Gameweek lifecycle

A Gameweek progresses through:

1. Upcoming
2. Open
3. Closed
4. Finalizing
5. Finalized

Only valid state transitions are permitted.

## 6. Gameweek Payment

- The Gameweek entry fee is GH₵5.
- Payments are processed through Paystack.
- A user can only have one successful payment for a particular Gameweek.
- A payment must be associated with a specific league member and Gameweek.
- A successful payment makes the member eligible for that Gameweek's prizes.
- Pending, failed, or abandoned payments do not make a member prize-eligible.
- Paystack transaction references must be unique.

## 7. Prize Eligibility

A player is eligible to win a Gameweek prize only if:

1. They are a member of The Sharks Pro Max.
2. They have successfully paid the GH₵5 Gameweek entry fee.
3. Their FPL Gameweek result is available.

A player who does not pay:

- May still have their FPL score displayed.
- Is not eligible to win a prize.

## 8. FPL Scores

- FPL is the source of truth for Gameweek scores.
- The application retrieves FPL Gameweek results through the FPL API.
- The application stores the relevant FPL data required for the competition.
- The application does not attempt to reproduce the entire FPL website.
- The application primarily displays information relevant to The Sharks Pro Max competition.

## 9. Gameweek Ranking

- Eligible players are ranked according to their FPL Gameweek ranking.
- FPL's ranking/tiebreaking mechanism is used when players have equal scores.
- The application does not invent its own tiebreaking mechanism.

## 10. Prize Pool

The Gameweek prize pool is based on successful Gameweek entry payments.

Example:

29 successful payments × GH₵5 = GH₵145 prize pool.

## 11. Prize Distribution

The Gameweek prize pool is distributed among the top three eligible players:

| Position | Percentage |
| -------- | ---------- |
| 1st      | 60%        |
| 2nd      | 30%        |
| 3rd      | 10%        |

The total distribution must equal 100%.

## 12. Prize Payouts

- A Gameweek can have a maximum of three prize records.
- Each prize belongs to a specific Gameweek and league member.
- A prize has a position, percentage, and calculated amount.
- Prize payout status must be tracked.
- A prize must not be paid more than once.

## 13. Authentication

ASP.NET Core Identity is used for user authentication and account management.

The system will support:

- Registration
- Login
- Logout
- Password hashing
- Password change
- Password reset
- JWT access tokens
- Refresh tokens
- Role-based authorization

The application will have at least two roles:

- Player
- Admin

## 14. Admin

The admin has additional permissions to:

- View league members
- Manage Gameweeks
- View payment statuses
- Synchronize FPL data
- Finalize Gameweeks
- Review eligible players
- Review prize calculations
- Manage prize payouts

Administrative functionality must be protected by role-based authorization.

## 15. Payment Integrity

The system must protect against:

- Duplicate payments
- Duplicate payment processing
- Invalid Paystack webhook requests
- A payment being associated with the wrong Gameweek
- A player receiving eligibility from an unsuccessful payment
- A prize being paid more than once

## 16. Data Integrity

The following must be unique:

- A user's league membership
- A Gameweek number within a season
- A payment for a member/Gameweek combination
- A Gameweek result for a member/Gameweek combination
- A prize position within a Gameweek
- A Paystack transaction reference

## 17. Money

- All competition monetary values are denominated in Ghanaian Cedi (GHS/GH₵).
- Monetary calculations must be performed by the backend.
- The frontend must not be responsible for calculating prize amounts.
- Prize calculations must use exact monetary values and avoid floating-point inaccuracies.
