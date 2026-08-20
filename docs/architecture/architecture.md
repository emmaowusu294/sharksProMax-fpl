# The Sharks Pro Max — System Architecture

## 1. Overview

The Sharks Pro Max is a web application for managing a private Fantasy Premier League (FPL) mini-league.

The system manages:

- Player registration and authentication
- FPL team association
- Gameweek participation
- Gameweek entry payments
- FPL Gameweek results
- Player eligibility
- Gameweek winner determination
- Prize calculation
- Prize payout tracking
- Administrative management

The system does **not** attempt to replace the official Fantasy Premier League website.

FPL remains the source of truth for fantasy football scores and rankings, while The Sharks Pro Max focuses on the private competition and its financial rules.

---

# 2. Architectural Approach

The backend uses a combination of:

- **Clean Architecture**
- **Domain-Driven Design (DDD) principles**
- **SOLID principles**
- **Dependency Inversion**
- **Rich Domain Models**

The primary architectural goal is to keep the application's business rules independent from technical implementation details.

The core business rules should not depend on:

- ASP.NET Core
- Entity Framework Core
- PostgreSQL
- Paystack
- FPL API
- JWT libraries
- HTTP infrastructure

This allows infrastructure and external services to change without requiring the core business logic to be rewritten.

---

# 3. High-Level Architecture

The system is divided into four main backend projects:

```text
backend/
│
├── SharksProMax.slnx
│
├── src/
│   ├── SharksProMax.Domain/
│   ├── SharksProMax.Application/
│   ├── SharksProMax.Infrastructure/
│   └── SharksProMax.API/
│
└── tests/
    ├── SharksProMax.Domain.Tests/
    ├── SharksProMax.Application.Tests/
    └── SharksProMax.Integration.Tests/
```

````

The layers have the following responsibilities:

```text
┌───────────────────────────────────────────┐
│                   API                     │
│       HTTP / Controllers / Auth           │
└─────────────────────┬─────────────────────┘
                      │
                      ▼
┌───────────────────────────────────────────┐
│               APPLICATION                 │
│       Use Cases / Orchestration           │
└─────────────────────┬─────────────────────┘
                      │
                      ▼
┌───────────────────────────────────────────┐
│                  DOMAIN                   │
│      Entities / Rules / Business Logic    │
└───────────────────────────────────────────┘

┌───────────────────────────────────────────┐
│              INFRASTRUCTURE               │
│ Database / Identity / Paystack / FPL API │
└───────────────────────────────────────────┘
```

Infrastructure implements technical concerns required by the inner layers.

---

# 4. Domain Layer

Project:

```text
SharksProMax.Domain
```

The Domain layer contains the **core business model** of the application.

It represents concepts and rules that exist regardless of the technology used to implement the system.

Potential domain concepts include:

- League
- Season
- Gameweek
- LeagueMember
- Payment
- GameweekResult
- Prize
- Money

The Domain layer may contain:

```text
Entities
Value Objects
Aggregates
Domain Services
Domain Events
Enums
Domain Exceptions
Business Rules / Invariants
```

### Domain Independence

The Domain must not reference:

```text
ASP.NET Core
Entity Framework Core
PostgreSQL
Paystack
FPL API
JWT
HTTP clients
```

The Domain should be capable of being tested without a database, web server, or external service.

---

# 5. Application Layer

Project:

```text
SharksProMax.Application
```

The Application layer contains the application's **use cases**.

It coordinates the execution of business operations while keeping infrastructure concerns outside the layer.

Examples of application use cases include:

```text
Register User
Login User
Join League
Initialize Gameweek Payment
Process Payment Confirmation
Synchronize FPL Results
Finalize Gameweek
Determine Winners
Calculate Prizes
Process Prize Payout
```

The Application layer:

- Uses domain entities and services
- Coordinates workflows
- Defines application-specific interfaces
- Handles application-level validation
- Coordinates persistence
- Does not implement external service details

Examples of interfaces that may be defined here:

```csharp
IFplService
IPaymentGateway
ICurrentUserService
```

The Application layer depends on the Domain.

It must not depend directly on Infrastructure.

---

# 6. Infrastructure Layer

Project:

```text
SharksProMax.Infrastructure
```

The Infrastructure layer contains implementations of technical and external concerns.

It is responsible for communicating with systems outside the application's core.

Examples include:

```text
Entity Framework Core
PostgreSQL
ASP.NET Core Identity
JWT infrastructure
Paystack
FPL API
External HTTP services
Persistence
Background jobs
```

Infrastructure implements interfaces required by the Application layer.

For example:

```text
Application
    │
    └── IPaymentGateway
             ▲
             │ implements
             │
Infrastructure
    │
    └── PaystackPaymentGateway
```

The Application layer therefore does not need to know that Paystack is being used.

---

# 7. API Layer

Project:

```text
SharksProMax.API
```

The API layer is the entry point into the backend.

It is responsible for exposing HTTP endpoints and composing the application.

Responsibilities include:

- Controllers
- HTTP request handling
- HTTP response handling
- Authentication middleware
- Authorization
- Dependency injection configuration
- Exception handling
- OpenAPI configuration
- Application startup

Controllers should remain thin.

A controller should generally:

```text
Receive request
      ↓
Validate / bind request
      ↓
Invoke Application use case
      ↓
Return HTTP response
```

Controllers should not contain core business rules.

For example, a controller should not calculate:

```text
Prize = PrizePool × 60%
```

That calculation belongs in the appropriate domain/application logic.

---

# 8. Dependency Direction

The dependency direction is intentionally inward.

```text
                 ┌───────────────┐
                 │      API      │
                 └───────┬───────┘
                         │
                         ▼
                 ┌───────────────┐
                 │ APPLICATION   │
                 └───────┬───────┘
                         │
                         ▼
                 ┌───────────────┐
                 │    DOMAIN     │
                 └───────────────┘


                 ┌───────────────┐
                 │INFRASTRUCTURE │
                 └───────┬───────┘
                         │
                    ┌────┴────┐
                    ▼         ▼
              APPLICATION   DOMAIN
```

Allowed project references:

```text
Application → Domain

Infrastructure → Application
Infrastructure → Domain

API → Application
API → Infrastructure
```

Prohibited dependencies:

```text
Domain → Application
Domain → Infrastructure
Domain → API

Application → Infrastructure
Application → API

Infrastructure → API
```

The purpose of these restrictions is to prevent business logic from becoming coupled to technical implementation details.

---

# 9. Dependency Inversion

The system follows the Dependency Inversion Principle.

When the Application layer requires an external capability, it can define an abstraction.

For example:

```csharp
public interface IPaymentGateway
{
    Task<PaymentInitializationResult> InitializeAsync(...);
}
```

Infrastructure then provides the implementation:

```text
IPaymentGateway
      ▲
      │
      │ implements
      │
PaystackPaymentGateway
```

This means the Application layer depends on an abstraction rather than Paystack itself.

The same approach may be used for the FPL integration:

```text
IFplService
      ▲
      │
      │ implements
      │
FplApiService
```

---

# 10. Domain-Driven Design

DDD principles are used to model the application around the actual business concepts of the competition.

The domain is not designed merely as a collection of database tables.

Instead, domain objects should contain meaningful behavior and protect their own invariants.

For example, instead of allowing arbitrary state changes:

```csharp
gameweek.Status = GameweekStatus.Finalized;
```

the domain should expose behavior:

```csharp
gameweek.Finalize();
```

The `Gameweek` entity can then determine whether finalization is currently valid.

This creates a richer and safer domain model.

---

# 11. Aggregates

The initial domain model identifies the following aggregate roots:

### League

Represents the competition itself.

### LeagueMember

Represents a user's participation in the competition.

### Gameweek

Represents a Gameweek and its business lifecycle.

Aggregate boundaries will be kept intentionally small.

The system should not automatically load every payment, result, and related object whenever a Gameweek is retrieved.

Aggregate boundaries exist to protect business consistency, not simply to mirror database relationships.

---

# 12. Rich Domain Model

Domain entities should control important state transitions.

For example:

```text
Gameweek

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

Invalid transitions should be rejected by the domain.

For example:

```text
Finalized → Open
```

should not be possible through normal domain operations.

Similarly, important payment transitions should be controlled by the Payment domain model.

---

# 13. Value Objects

Value Objects will be used where they provide meaningful domain behavior.

The primary initial Value Object is:

```text
Money
```

`Money` represents:

```text
Amount
Currency
```

Example:

```text
GH₵5.00
```

Money calculations must avoid floating-point precision problems.

The frontend must not be responsible for authoritative monetary calculations.

---

# 14. Domain Services

Some business operations require information from multiple domain objects and therefore do not naturally belong to one entity.

A potential Domain Service is:

```text
WinnerDeterminationService
```

It may be responsible for:

1. Identifying Gameweek participants.
2. Determining payment eligibility.
3. Applying FPL ranking.
4. Selecting the top three eligible players.
5. Calculating prize allocations.

Domain Services should only be introduced when the behavior does not naturally belong to an entity or value object.

---

# 15. Business Rules and Architecture

The architecture exists primarily to protect business rules.

Important rules include:

```text
A Gameweek costs GH₵5.

A player must successfully pay
to become prize-eligible.

Only eligible players can receive prizes.

FPL determines Gameweek ranking.

The top three eligible players receive prizes.

Prize distribution:
1st → 60%
2nd → 30%
3rd → 10%.

A finalized Gameweek cannot be modified
through normal operations.
```

These rules should not be implemented solely in:

```text
Controllers
Frontend
Database triggers
```

They should be represented in the Domain and Application layers where appropriate.

---

# 16. FPL Integration

Fantasy Premier League is an external system.

FPL provides the application's fantasy football data.

The system uses FPL information such as:

- League members
- FPL Entry IDs
- FPL team names
- Gameweek points
- Total points
- Rankings

The application does not attempt to recreate the complete FPL website.

The official FPL website remains the primary platform for:

- Team management
- Transfers
- Captain selection
- Squad management
- Other FPL functionality

The Sharks Pro Max application focuses on the private competition.

The FPL integration belongs in Infrastructure.

The Application layer communicates with it through an abstraction such as:

```text
IFplService
```

---

# 17. Paystack Integration

Paystack is the external payment provider.

The payment architecture follows:

```text
Player
   ↓
Frontend
   ↓
API
   ↓
Application
   ↓
IPaymentGateway
   ↓
Paystack
```

Payment confirmation should not rely solely on the frontend.

The backend must verify successful transactions.

Paystack webhook requests must also be validated before they are trusted.

The system must protect against:

- Duplicate payment processing
- Invalid transaction references
- Incorrect Gameweek association
- Unverified payment confirmations
- Duplicate eligibility
- Duplicate prize payouts

---

# 18. Authentication and Authorization

ASP.NET Core Identity is responsible for account management.

Authentication-related functionality includes:

- Registration
- Login
- Logout
- Password hashing
- Password change
- Password reset
- User management
- Role management

JWT-based authentication will be used for API authorization.

Initial roles:

```text
Player
Admin
```

Administrative endpoints must require appropriate authorization.

Identity implementation details belong in Infrastructure.

The API layer configures authentication and authorization middleware.

---

# 19. Persistence

PostgreSQL is the primary relational database.

Entity Framework Core is used for persistence.

EF Core-specific implementation belongs in Infrastructure.

Infrastructure will contain:

```text
AppDbContext
Entity Configurations
Migrations
Persistence Implementations
```

Domain entities should remain independent of EF Core-specific implementation details wherever practical.

Database configuration should therefore be separated from the domain model.

---

# 20. Repository Strategy

Repositories will not be created automatically for every entity.

A repository should exist when it provides meaningful abstraction or domain/application value.

We will avoid unnecessary abstractions such as:

```text
IBaseRepository<T>
Repository<T>
```

unless there is a concrete reason to introduce them.

Potential repositories may include:

```text
IGameweekRepository
ILeagueMemberRepository
IPaymentRepository
```

The exact repository strategy will be determined during implementation.

EF Core itself already provides substantial data-access functionality, so adding abstractions should solve a real architectural problem rather than simply follow a pattern.

---

# 21. Gameweek Lifecycle

A Gameweek follows a controlled lifecycle:

```text
Upcoming
   ↓
Open
   ↓
Closed
   ↓
Finalizing
   ↓
Finalized
```

The general process is:

```text
Gameweek opens
      ↓
Players pay GH₵5
      ↓
Payments confirmed
      ↓
Gameweek closes
      ↓
FPL results synchronized
      ↓
Eligible players determined
      ↓
FPL rankings applied
      ↓
Top three determined
      ↓
60/30/10 calculated
      ↓
Prizes created
      ↓
Gameweek finalized
```

Once finalized, the Gameweek becomes effectively immutable through normal application operations.

---

# 22. Testing Architecture

Testing follows the architectural boundaries.

## Domain Tests

Project:

```text
SharksProMax.Domain.Tests
```

Tests pure business behavior.

Examples:

- Gameweek state transitions
- Payment state transitions
- Eligibility rules
- Prize distribution
- Money calculations
- Domain invariants

These tests should not require:

- PostgreSQL
- Paystack
- FPL
- ASP.NET Core

---

## Application Tests

Project:

```text
SharksProMax.Application.Tests
```

Tests application use cases and orchestration.

Examples:

- Registration workflow
- Payment initialization
- Payment confirmation
- FPL synchronization
- Gameweek finalization
- Winner determination

External dependencies can be replaced with mocks, stubs, or fakes where appropriate.

---

## Integration Tests

Project:

```text
SharksProMax.Integration.Tests
```

Tests multiple components working together.

Examples:

- API + Application + Infrastructure
- Database persistence
- ASP.NET Identity
- Authentication
- Authorization
- Payment webhook processing

Integration tests verify that independently correct components also work correctly together.

---

# 23. Frontend Boundary

The frontend is located separately:

```text
frontend/
```

The frontend communicates with the backend through HTTP APIs.

The frontend is responsible for:

- UI
- User interaction
- Client-side state
- Displaying backend data

The frontend is **not** the source of truth for business rules.

For example, the frontend may display:

```text
Prize: GH₵87
```

but it must not independently determine:

```text
Prize = PrizePool × 0.60
```

The backend remains authoritative.

---

# 24. Security Principles

The application must:

- Never store plaintext passwords.
- Never commit secrets to source control.
- Never expose JWT secrets.
- Never expose Paystack secret keys.
- Never expose database credentials.
- Verify payment transactions on the backend.
- Validate Paystack webhooks.
- Protect administrative endpoints.
- Validate incoming user data.
- Avoid unnecessarily exposing users' MoMo numbers.
- Store secrets through environment variables or secure configuration.
- Ensure sensitive configuration is excluded from Git.

---

# 25. Configuration and Secrets

Environment-specific configuration must not be hard-coded.

Examples include:

```text
Database connection strings
JWT signing keys
Paystack secret keys
External API configuration
```

Development secrets should be stored using appropriate local development mechanisms.

Production secrets should be stored using the hosting provider's secure configuration or secret-management system.

No production secret should be committed to GitHub.

---

# 26. Scalability Considerations

The initial application is designed for one private FPL league.

Therefore, the architecture should remain simple enough for the current scale.

However, domain concepts should not unnecessarily prevent future expansion.

Potential future capabilities include:

- Multiple leagues
- Multiple competitions
- Multiple payment providers
- Automated prize payouts
- Notifications
- Advanced statistics
- Additional seasons
- Mobile clients

These features should only be introduced when required.

The system should avoid premature abstraction.

---

# 27. Architectural Goals

The architecture should provide:

### Maintainability

Business rules should be easy to locate and modify.

### Testability

Core logic should be testable without external infrastructure.

### Separation of Concerns

Each layer should have a clear responsibility.

### Replaceability

External services such as Paystack and the FPL API should not be deeply coupled to business logic.

### Consistency

Important business rules should be enforced centrally.

### Simplicity

The architecture should remain proportional to the size and requirements of the application.

---

# 28. Current Architecture Summary

```text
                         CLIENT
                           │
                           ▼
                  ┌─────────────────┐
                  │       API       │
                  │ ASP.NET Core    │
                  └────────┬────────┘
                           │
                           ▼
                  ┌─────────────────┐
                  │  APPLICATION    │
                  │    Use Cases    │
                  └────────┬────────┘
                           │
                           ▼
                  ┌─────────────────┐
                  │     DOMAIN      │
                  │ Business Rules  │
                  │ Entities        │
                  │ Value Objects   │
                  │ Domain Services │
                  └─────────────────┘

                           ▲
                           │
                  ┌────────┴────────┐
                  │ INFRASTRUCTURE  │
                  │                 │
                  │ EF Core         │
                  │ PostgreSQL      │
                  │ Identity        │
                  │ Paystack        │
                  │ FPL API         │
                  └─────────────────┘
```

The Domain is the core of the system.

Infrastructure provides implementations for technical concerns.

The API exposes the application to clients.

The Application layer coordinates use cases.

---

# 29. Architectural Principle

The central architectural principle is:

> **Business rules should not depend on implementation details. Implementation details should depend on business rules.**

This means that changing:

```text
Paystack
PostgreSQL
FPL API implementation
HTTP framework details
Authentication infrastructure
```

should not require rewriting the core competition rules.

The architecture exists to protect the domain.
````
