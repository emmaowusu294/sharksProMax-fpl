namespace SharksProMax.Infrastructure.Results;

// Someone came back, and we could not save all their old scores right away. The
// automatic save looks at this, and tries again.
public class SaveReminder
{
    private volatile bool _isAsked;

    public void Ask() => _isAsked = true;

    // True once for every time somebody asked.
    public bool Take()
    {
        var wasAsked = _isAsked;
        _isAsked = false;

        return wasAsked;
    }
}
