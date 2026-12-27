using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Infrastructure.Members;

// Finds members who have left our league on the FPL website. It only looks. An
// admin decides what to do.
public class LeagueCheck
{
    private readonly FplApi _fplApi;

    public LeagueCheck(FplApi fplApi)
    {
        _fplApi = fplApi;
    }

    // A wrong warning is worse than a late one. FPL can send a list that is not
    // complete, so for every missing team we also ask FPL for that team itself.
    // Only when both say the same, the team has really left.
    public async Task<IReadOnlySet<int>> FindLeftAsync(
        IEnumerable<int> entryIds, CancellationToken cancellationToken)
    {
        HashSet<int> league;

        try
        {
            league = (await _fplApi.GetLeagueAsync(cancellationToken))
                .Select(team => team.EntryId)
                .ToHashSet();
        }
        catch (FplUnavailableException)
        {
            return new HashSet<int>();
        }

        // An empty league cannot be true.
        if (league.Count == 0)
        {
            return new HashSet<int>();
        }

        var answers = await Task.WhenAll(entryIds
            .Where(id => !league.Contains(id))
            .Select(async id => (Id: id, IsIn: await IsInLeagueAsync(id))));

        // A team is missing in the list, but it is in our league. So the list
        // is not complete, and we do not trust any of it.
        if (answers.Any(answer => answer.IsIn == true))
        {
            return new HashSet<int>();
        }

        return answers.Where(answer => answer.IsIn == false).Select(answer => answer.Id).ToHashSet();
    }

    // Null when FPL does not say it.
    private async Task<bool?> IsInLeagueAsync(int entryId)
    {
        try
        {
            return await _fplApi.IsInLeagueAsync(entryId);
        }
        catch (FplUnavailableException)
        {
            return null;
        }
    }
}
