namespace SharksProMax.API.Security;

public enum LoginResult
{
    Success,
    WrongCode,
    TooManyFailures
}

// The backup limit. It counts wrong codes from everyone together, in case an
// attacker uses many different addresses. Correct logins are not counted.
//
// The count is kept in memory, so it starts again when the API restarts.
public class FailedLoginGuard
{
    public const int MaxFailures = 30;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(15);

    private readonly TimeProvider _clock;
    private readonly Lock _lock = new();

    private DateTimeOffset _windowStart;
    private int _failures;

    public FailedLoginGuard(TimeProvider clock)
    {
        _clock = clock;
        _windowStart = clock.GetUtcNow();
    }

    public LoginResult TryLogin(Func<bool> isCodeCorrect)
    {
        // The lock lets one login through at a time, so nobody can get extra
        // guesses by sending a thousand requests in the same moment.
        lock (_lock)
        {
            var now = _clock.GetUtcNow();

            if (now - _windowStart >= Window)
            {
                _windowStart = now;
                _failures = 0;
            }

            if (_failures >= MaxFailures)
            {
                return LoginResult.TooManyFailures;
            }

            if (isCodeCorrect())
            {
                return LoginResult.Success;
            }

            _failures++;

            return LoginResult.WrongCode;
        }
    }
}
