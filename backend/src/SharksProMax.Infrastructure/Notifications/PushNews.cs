namespace SharksProMax.Infrastructure.Notifications;

// A bell inside the API. Whoever saves something rings it, and the background
// work then looks in the database. Without it we would have to look every
// minute, and the database could never sleep.
public class PushNews
{
    private int _count;
    private int _failedSave;

    public int Count => Volatile.Read(ref _count);

    public void Ring() => Interlocked.Increment(ref _count);

    // The gameweek that could not be saved, or 0.
    public int FailedSave => Volatile.Read(ref _failedSave);

    public void SaveFailed(int gameweek)
    {
        Volatile.Write(ref _failedSave, gameweek);
        Ring();
    }

    public void SaveWorked() => Volatile.Write(ref _failedSave, 0);
}
