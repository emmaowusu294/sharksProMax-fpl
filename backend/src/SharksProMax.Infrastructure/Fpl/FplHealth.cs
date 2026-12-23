namespace SharksProMax.Infrastructure.Fpl;

// Protects FPL and our visitors.
// 1. We never make more than 4 calls to FPL at the same time.
// 2. When FPL is down we stop asking for 30 seconds, so visitors quickly see
//    saved results instead of waiting for call after call to fail.
public class FplHealth
{
    private const int CallsAtATime = 4;
    private const int FailuresInARow = 3;
    private static readonly TimeSpan Pause = TimeSpan.FromSeconds(30);

    private readonly SemaphoreSlim _places = new(CallsAtATime);
    private readonly TimeProvider _clock;
    private readonly Lock _lock = new();

    private int _failures;
    private DateTimeOffset _downUntil = DateTimeOffset.MinValue;

    public FplHealth(TimeProvider clock)
    {
        _clock = clock;
    }

    public bool IsDown
    {
        get
        {
            lock (_lock)
            {
                return _clock.GetUtcNow() < _downUntil;
            }
        }
    }

    public void Worked()
    {
        lock (_lock)
        {
            _failures = 0;
        }
    }

    public void Failed(bool isSerious)
    {
        lock (_lock)
        {
            _failures++;

            if (isSerious || _failures >= FailuresInARow)
            {
                _downUntil = _clock.GetUtcNow() + Pause;
                _failures = 0;
            }
        }
    }

    // Use with "using", so the place is given back when the call ends.
    public async Task<IDisposable> WaitForPlaceAsync()
    {
        await _places.WaitAsync();

        return new Place(_places);
    }

    private sealed class Place(SemaphoreSlim places) : IDisposable
    {
        public void Dispose() => places.Release();
    }
}
