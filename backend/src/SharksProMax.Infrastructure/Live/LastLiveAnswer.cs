using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Infrastructure.Live;

// Remembers the newest live answer, for when FPL stops answering.
// It is only in memory, so it is empty after the API restarts.
public class LastLiveAnswer
{
    private volatile LiveDto? _answer;

    public LiveDto? Get() => _answer;

    public void Save(LiveDto answer) => _answer = answer;
}
