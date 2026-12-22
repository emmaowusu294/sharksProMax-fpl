# Requirements

## Who uses it

- **Visitors:** the 31 managers in the league. They do not need an account.
- **Admin:** logs in with one access code.

## Working now

- See the latest leaderboard with Sharks scoring, and search it.
- See which chips were used and how many points were lost on transfers.
- See the fixtures, scores, goals and assists of any gameweek.
- Admin can log in and out.

## Planned next

- Saved results, so the site still works when FPL is down
- Asking to join, with admin approval
- Leaderboards by gameweek, month and season
- A page for each member
- "Copy results for WhatsApp" for the admin

## Must always be true

- Works well on a phone that is 360px wide.
- No public page or endpoint shows private details such as emails or phone
  numbers.
- Admin login attempts are limited.
- FPL is called gently: answers are remembered for a while, and at most 4
  managers are loaded at a time.

## Not part of this app

- Changing FPL teams. Members do that on the official FPL site.
- Member accounts and passwords.
