namespace SharksProMax.Application.Common.Events;

public interface IEventHandler<TEvent>
{
    Task HandleAsync(
        TEvent @event,
        CancellationToken cancellationToken = default);
}