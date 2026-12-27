# Requirements

## Who uses it

- **Visitors:** everyone in the league. They do not need an account.
- **Admin:** logs in with one access code.

## Working now

- See the latest leaderboard with Sharks scoring, and search it.
- See which chips were used and how many points were lost on transfers.
- See the fixtures, scores, goals and assists of any gameweek.
- See leaderboards by gameweek, month and season.
- See the weekly winner among the teams that are in.
- Home shows the week first: my place this week, my pitch, the top 3 and one
  story. During matches it shows three live stories. Nothing is said twice.
- Read every story of the week on the Stories page.
- See who is in for the next gameweek, before the deadline.
- Find a team by typing any part of its name, or of the person.
- Put the site on the Home Screen of a phone. The app is called "Sharks FPL" there.
- See a page for each member, with their team on a pitch for any gameweek.
- Compare two teams in any gameweek, and share the link.
- See every gameweek and month winner of a season, and who has the most wins.
- See last season's top 3 while a new season has not started.
- Ask to join the site.
- See saved results and pitches when FPL is down.
- Turn any story, the gameweek winner, the manager of the month or a team's week
  into a flyer, on one page with three steps: the story, the design and the size.
  People choose, but they cannot change the words.
- Make a flyer of any team on a pitch, for any gameweek that has started, and a
  flyer of two teams from Compare.
- Get notifications on a phone: the deadline, "You're in", the teams are open,
  first place, the winner and the best stories. Each kind can be turned off.
- Admin can approve and remove members, tick weekly entries, see how scores
  were worked out, save results, copy the results or the entries list for WhatsApp,
  and share a flyer for the next deadline.

## Planned next

- Follow a member from one season to the next, see
  [the design](../decisions/linking-seasons.md)

## Must always be true

- Works well on a phone that is 360px wide.
- A flyer only says what the app says, with the same numbers. While scores can
  change, it says "Not final" with the time.
- A pitch flyer is only made when the points of the players, minus transfer
  costs, match the Sharks points.
- No public page or endpoint shows private details such as emails or phone
  numbers.
- Admin login attempts are limited.
- A notification never comes twice, never between 22:00 and 07:00, and never shows
  a team, captain or transfer before the deadline.
- The phone's own question about notifications only comes after a tap on our button.
- FPL is called gently: answers are remembered for a while, and at most 4
  managers are loaded at a time.

## Not part of this app

- Changing FPL teams. Members do that on the official FPL site.
- Member accounts and passwords.
