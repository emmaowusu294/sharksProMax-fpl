# The Sharks Pro Max — Domain Model

## 1. Purpose

This document defines the core domain model of The Sharks Pro Max application.

The domain model describes the business concepts, relationships, responsibilities, invariants, and behaviors that govern the competition.

The model is intentionally independent of:

- ASP.NET Core
- Entity Framework Core
- PostgreSQL
- Paystack
- Fantasy Premier League API
- JWT
- HTTP

---

# 2. Domain Overview

The core domain revolves around:

```text
User
   │
   ▼
LeagueMember
   │
   ▼
League
   │
   ▼
Season
   │
   ▼
Gameweek
   │
   ├── Payment
   ├── GameweekResult
   └── Prize
```

The most important business relationship is:

```text
LeagueMember
      │
      ├── Payment ─────────► Gameweek
      │
      └── Result ──────────► Gameweek
```

A member becomes eligible for a Gameweek prize only when they have a successful payment for that Gameweek.

---

# 3. User

## Purpose

`User` represents an authenticated account in the system.

Authentication concerns are handled primarily through ASP.NET Core Identity.

A User represents the person's identity within the application.

### Important properties

Conceptually:

```text
User
├── Id
├── FirstName
├── LastName
├── Email
├── MoMoNumber
└── Authentication information
```

The User should not contain competition-specific behavior that belongs to `LeagueMember`.

### Important distinction

A `User` is an application account.

A `LeagueMember` represents that user's participation in The Sharks Pro Max.

Therefore:

```text
User ≠ LeagueMember
```

A user may exist as an authenticated account without necessarily being an active competition member.

---

# 4. League

## Purpose

`League` represents a private competition.

The initial system supports one league:

```text
The Sharks Pro Max
```

with FPL League ID:

```text
1289160
```

### Conceptual properties

```text
League
├── Id
├── Name
├── FplLeagueId
└── CreatedAt
```

### Responsibilities

The League represents:

- The competition identity
- The relationship between members and the competition
- League-level configuration

The League should not be responsible for calculating individual Gameweek winners.

---

# 5. LeagueMember

## Purpose

`LeagueMember` represents a User's participation in The Sharks Pro Max.

### Conceptual properties

```text
LeagueMember
├── Id
├── UserId
├── LeagueId
├── FplEntryId
├── FplTeamName
├── JoinedAt
└── Status
```

### Responsibilities

LeagueMember is responsible for:

- Representing participation in the competition
- Maintaining the association with an FPL team
- Maintaining membership state

### Domain behaviors

Potential behaviors include:

```text
LinkFplTeam()
ChangeFplTeam()
LeaveLeague()
```

The FPL Entry ID is an internal identifier obtained from the FPL API.

Users do not manually provide the FPL Entry ID during registration.

---

# 6. Season

## Purpose

`Season` represents a competition season.

Example:

```text
2026/27
```

A season contains Gameweeks 1–38.

### Conceptual properties

```text
Season
├── Id
├── Name
├── StartDate
└── EndDate
```

### Responsibilities

Season provides the boundary for historical competition data.

Gameweek numbers are unique within a Season.

For example:

```text
Season 2026/27
├── Gameweek 1
├── Gameweek 2
├── Gameweek 3
├── ...
└── Gameweek 38
```

The same Gameweek number can exist in another Season.

Therefore:

```text
2026/27 + Gameweek 1
```

and:

```text
2027/28 + Gameweek 1
```

are different Gameweeks.

---

# 7. Gameweek

## Purpose

`Gameweek` represents a specific competition period.

It is one of the most important domain concepts.

### Conceptual properties

```text
Gameweek
├── Id
├── SeasonId
├── Number
├── StartDate
├── EndDate
├── EntryFee
└── Status
```

### Responsibilities

Gameweek controls its lifecycle.

### Lifecycle

```text
Upcoming
   │
   │ Open()
   ▼
Open
   │
   │ Close()
   ▼
Closed
   │
   │ BeginFinalization()
   ▼
Finalizing
   │
   │ Finalize()
   ▼
Finalized
```

### Domain behaviors

```text
Open()
Close()
BeginFinalization()
Finalize()
```

Invalid state transitions must be rejected.

For example:

```text
Finalized → Open
```

must not be allowed.

### Invariants

- Entry fee must be positive.
- Gameweek number must be valid.
- Gameweek belongs to exactly one Season.
- A finalized Gameweek cannot be modified through normal operations.
- A Season cannot contain duplicate Gameweek numbers.

---

# 8. Gameweek Status

The Gameweek status is represented by an enumeration.

Conceptually:

```text
GameweekStatus
├── Upcoming
├── Open
├── Closed
├── Finalizing
└── Finalized
```

The enum represents the current lifecycle state.

However, changing the state should happen through domain behavior rather than arbitrary property assignment.

---

# 9. Money

## Purpose

`Money` is a Value Object representing monetary values.

It should contain:

```text
Money
├── Amount
└── Currency
```

The competition uses:

```text
GHS
```

### Examples

```text
GH₵5.00
GH₵145.00
GH₵87.00
```

### Characteristics

Money should be:

- Immutable
- Value-based
- Safe for monetary calculations

Potential operations:

```text
Add()
Subtract()
Multiply()
```

Monetary calculations must avoid floating-point precision issues.

---

# 10. Payment

## Purpose

`Payment` represents a Gameweek entry payment.

A payment connects:

```text
LeagueMember
        │
        ▼
    Gameweek
```

### Conceptual properties

```text
Payment
├── Id
├── LeagueMemberId
├── GameweekId
├── Amount
├── Status
├── ProviderReference
├── CreatedAt
└── CompletedAt
```

### Payment lifecycle

Conceptually:

```text
Pending
   │
   ├── Successful
   │
   ├── Failed
   │
   └── Abandoned
```

### Domain behaviors

Potential behaviors:

```text
MarkAsSuccessful()
MarkAsFailed()
MarkAsAbandoned()
```

Payment state must not be changed arbitrarily.

### Invariants

- Payment must belong to a valid LeagueMember.
- Payment must belong to a valid Gameweek.
- Amount must match the Gameweek entry fee.
- Provider reference must be unique.
- A member cannot have more than one successful payment for the same Gameweek.
- A successful payment makes the member eligible for that Gameweek.

---

# 11. Payment Status

Conceptually:

```text
PaymentStatus
├── Pending
├── Successful
├── Failed
└── Abandoned
```

The exact state transitions will be enforced by the Payment domain model.

---

# 12. GameweekResult

## Purpose

`GameweekResult` represents a LeagueMember's performance in a specific Gameweek.

FPL is the source of truth for the result.

### Conceptual properties

```text
GameweekResult
├── Id
├── GameweekId
├── LeagueMemberId
├── Points
├── TotalPoints
├── FplRank
└── SyncedAt
```

### Responsibilities

The result represents imported FPL performance data.

The system does not calculate the player's FPL score.

FPL provides the score.

The application stores the relevant result.

### Invariants

- A result belongs to exactly one Gameweek.
- A result belongs to exactly one LeagueMember.
- A LeagueMember should have at most one result for a Gameweek.
- Points must be valid according to the data received from FPL.

---

# 13. Prize

## Purpose

`Prize` represents the reward earned by an eligible player for a Gameweek.

### Conceptual properties

```text
Prize
├── Id
├── GameweekId
├── LeagueMemberId
├── Position
├── Percentage
├── Amount
├── Status
├── PaidAt
└── PayoutReference
```

### Positions

Only three positions receive prizes:

```text
1st
2nd
3rd
```

### Distribution

```text
1st → 60%
2nd → 30%
3rd → 10%
```

### Responsibilities

Prize represents:

- The winner's position
- The prize allocation
- The amount
- The payout state

### Invariants

- Only eligible players can receive prizes.
- A Gameweek can have at most one prize for each position.
- A Gameweek can have a maximum of three prizes.
- Prize percentage must correspond to the position.
- Prize amount must be calculated by the backend.
- A prize must not be paid more than once.

---

# 14. Prize Status

Conceptually:

```text
PrizeStatus
├── Pending
├── Processing
├── Paid
└── Failed
```

The exact payout workflow may evolve depending on whether payouts are automated or manually processed.

---

# 15. Eligibility

Eligibility is a critical business concept.

A player is eligible for a Gameweek prize when:

```text
LeagueMember
    AND
Successful Payment
    AND
Gameweek Result Exists
```

In simplified form:

```text
Eligible =
    Active League Member
    +
    Successful Gameweek Payment
    +
    Available FPL Result
```

An unpaid player may still appear in Gameweek standings.

However:

```text
Unpaid → Not eligible for prize
```

Eligibility must be determined by the backend.

The frontend must never be the authority for eligibility.

---

# 16. Winner Determination

Winner determination combines:

```text
Gameweek
LeagueMembers
Payments
GameweekResults
```

The process is:

```text
Gameweek
    │
    ▼
Find participating members
    │
    ▼
Check successful payments
    │
    ▼
Remove unpaid members from prize eligibility
    │
    ▼
Retrieve FPL results
    │
    ▼
Apply FPL ranking / tiebreaking
    │
    ▼
Select top three eligible players
    │
    ▼
Calculate prizes
```

The top three receive:

```text
1st → 60%
2nd → 30%
3rd → 10%
```

---

# 17. Tiebreaking

The application will use the FPL ranking/tiebreaking mechanism rather than creating an independent competition tiebreaker.

The FPL ranking is treated as authoritative for determining ordering when Gameweek scores are tied.

This prevents the application from introducing a separate ranking system that could conflict with FPL.

---

# 18. Prize Pool

The prize pool is determined from successful Gameweek payments.

Formula:

```text
Prize Pool =
Number of Successful Payments × Gameweek Entry Fee
```

Example:

```text
29 successful payments
×
GH₵5
=
GH₵145
```

Prize distribution:

```text
GH₵145 × 60% = GH₵87.00

GH₵145 × 30% = GH₵43.50

GH₵145 × 10% = GH₵14.50
```

The backend is responsible for these calculations.

---

# 19. Aggregate Roots

The initial aggregate roots are:

```text
League
LeagueMember
Gameweek
```

The aggregate boundaries are designed around business consistency rather than database relationships.

---

# 20. League Aggregate

The League aggregate represents the competition.

Conceptually:

```text
League
```

It owns league-level rules.

The League does not directly manage all Gameweek payments, results, and prizes.

Those objects belong to their own appropriate boundaries.

---

# 21. LeagueMember Aggregate

The LeagueMember aggregate represents participation in the competition.

Conceptually:

```text
LeagueMember
```

It manages membership-related behavior such as FPL team association.

The LeagueMember does not own the entire payment history or every Gameweek result.

Those relationships are handled independently.

---

# 22. Gameweek Aggregate

Gameweek is responsible for its lifecycle and Gameweek-specific business state.

Conceptually:

```text
Gameweek
```

It is associated with:

- Payments
- Results
- Prizes

However, these objects do not necessarily need to be loaded into the aggregate every time a Gameweek is accessed.

Persistence and query requirements will determine how the relationships are loaded.

---

# 23. Domain Services

Some business operations span multiple aggregates.

For example:

```text
WinnerDeterminationService
```

may coordinate:

```text
LeagueMember
Payment
GameweekResult
Gameweek
Prize
```

The service should:

1. Identify eligible members.
2. Obtain their Gameweek results.
3. Apply FPL ranking.
4. Determine the top three.
5. Calculate prize allocations.

A Domain Service should only be introduced when the operation does not naturally belong to one entity.

---

# 24. Domain Events

Domain Events may be introduced when an important domain occurrence needs to trigger additional behavior.

Potential events include:

```text
PaymentCompleted
GameweekFinalized
PrizeCreated
PrizePaid
```

For example:

```text
PaymentCompleted
       │
       └──► Member becomes eligible
```

or:

```text
GameweekFinalized
       │
       └──► Results/prizes become available
```

Domain Events will only be introduced where they provide meaningful value.

---

# 25. Domain Invariants

The following invariants must always hold.

## Gameweek

```text
- Entry fee must be positive.
- Gameweek belongs to one Season.
- Gameweek number is unique within a Season.
- Invalid lifecycle transitions are rejected.
- Finalized Gameweeks cannot be modified normally.
```

## LeagueMember

```text
- A User can have only one membership in the league.
- A membership can have only one active FPL team association.
```

## Payment

```text
- Payment belongs to one Gameweek.
- Payment belongs to one LeagueMember.
- Payment amount must match the Gameweek fee.
- Provider reference must be unique.
- Duplicate successful payments are prohibited.
```

## GameweekResult

```text
- One result per member per Gameweek.
- Result belongs to a valid Gameweek.
- Result belongs to a valid LeagueMember.
```

## Prize

```text
- Only eligible players receive prizes.
- Maximum three prizes per Gameweek.
- Position must be 1, 2, or 3.
- Each position can only occur once per Gameweek.
- Distribution must equal 100%.
- Paid prizes cannot be paid again.
```

---

# 26. Domain Model Summary

```text
                         User
                          │
                          │
                          ▼
                    LeagueMember
                     │        │
                     │        │
                     ▼        ▼
                  Payment   Result
                     │        │
                     └───┬────┘
                         │
                         ▼
                      Gameweek
                         │
                         ▼
                       Prize
```

Additional relationship:

```text
League
   │
   ├── LeagueMembers
   │
   └── Seasons
          │
          └── Gameweeks
```

---

# 27. Important Domain Principle

The domain model should represent **behavior**, not merely database structure.

For example:

Bad:

```csharp
gameweek.Status = GameweekStatus.Finalized;
```

Preferred:

```csharp
gameweek.Finalize();
```

Bad:

```csharp
payment.Status = PaymentStatus.Successful;
```

Preferred:

```csharp
payment.MarkAsSuccessful();
```

Bad:

```csharp
prize.Amount = prizePool * 0.60m;
```

Preferred:

```text
Prize calculation is performed through
the appropriate domain/application behavior.
```

The purpose is to prevent invalid state and keep business rules centralized.

---

# 28. Implementation Order

The initial Domain implementation will be approached in the following order:

1. Value Objects
2. Enums
3. Entities
4. Domain behaviors
5. Domain invariants
6. Domain Services
7. Domain Events where necessary
8. Domain unit tests

Initial core types:

```text
Money
League
Season
LeagueMember
Gameweek
Payment
GameweekResult
Prize
```

The implementation should remain as simple as possible while correctly protecting the business rules.

---

# 29. Future Domain Considerations

The current domain model supports one league but should not unnecessarily prevent future expansion.

Potential future concepts include:

```text
Competition
Multiple Leagues
Multiple Payment Providers
Payout
Notification
SeasonStatistics
CompetitionStatistics
```
