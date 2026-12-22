namespace SharksProMax.Infrastructure.Fpl;

// Thrown when FPL does not answer, or sends something we cannot read.
public class FplUnavailableException : Exception
{
    public FplUnavailableException(string path, Exception? cause = null)
        : base($"FPL did not give a usable answer for {path}", cause)
    {
    }
}
