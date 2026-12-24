using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Infrastructure.Members;

// People rename their FPL team during the season. Our database learns the new
// name when a gameweek is saved, so until then we take it from FPL's own list.
//
// Every page uses this, so one team has one name everywhere, also in old weeks.
public class MemberNames
{
    private readonly FplApi _fplApi;

    public MemberNames(FplApi fplApi)
    {
        _fplApi = fplApi;
    }

    // Only changes the copies in memory. Nothing is saved here.
    public async Task UseNewestAsync(
        IEnumerable<SharksParticipant> members,
        CancellationToken cancellationToken)
    {
        Dictionary<int, Fpl.Models.FplLeagueStanding> league;

        try
        {
            // Kept for 5 minutes, so this is almost never a new call to FPL.
            league = (await _fplApi.GetLeagueAsync(cancellationToken))
                .ToDictionary(entry => entry.EntryId);
        }
        catch (FplUnavailableException)
        {
            // FPL is down. The names we saved are good enough.
            return;
        }

        foreach (var member in members)
        {
            // Someone who left the league keeps the last name we know.
            if (!league.TryGetValue(member.FplEntryId, out var entry))
            {
                continue;
            }

            if (!string.IsNullOrWhiteSpace(entry.EntryName))
            {
                member.TeamName = entry.EntryName;
            }

            if (!string.IsNullOrWhiteSpace(entry.PlayerName))
            {
                member.Name = entry.PlayerName;
            }
        }
    }
}
