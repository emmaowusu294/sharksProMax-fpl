using Microsoft.Extensions.DependencyInjection;

namespace SharksProMax.Application.Common.Events;

public class EventPublisher : IEventPublisher
{
    private readonly IServiceProvider _serviceProvider;

    public EventPublisher(IServiceProvider serviceProvider)
    {
        _serviceProvider = serviceProvider;
    }

    public async Task PublishAsync<TEvent>(
        TEvent @event,
        CancellationToken cancellationToken = default)
    {
        var handler =
            _serviceProvider.GetService<IEventHandler<TEvent>>();

        if (handler is null)
        {
            return;
        }

        await handler.HandleAsync(
            @event,
            cancellationToken);
    }
}