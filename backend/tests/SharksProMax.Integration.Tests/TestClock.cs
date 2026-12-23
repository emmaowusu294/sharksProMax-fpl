namespace SharksProMax.Integration.Tests;

// A clock that tests can move.
public class TestClock : TimeProvider
{
    // The day after the deadline of gameweek 5 in FakeFpl.
    public DateTimeOffset Now { get; set; } = new(2026, 9, 2, 10, 0, 0, TimeSpan.Zero);

    public override DateTimeOffset GetUtcNow() => Now;
}
