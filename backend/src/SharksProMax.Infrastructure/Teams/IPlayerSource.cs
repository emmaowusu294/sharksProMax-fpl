using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Teams;

// Where the players of a gameweek come from: FPL, or our saved copy. The pitch
// is built the same way from both.
public interface IPlayerSource
{
    bool HasAll(List<FplPick> picks);

    TeamPlayerDto Map(FplPick pick, int times);
}
