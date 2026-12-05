using System.Net.Http.Json;
using System.Threading.Channels;
using HHMS.Api.DTOs;

namespace HHMS.Api.Services
{
    public class AppointmentNotifier
    {
        private readonly Channel<AppointmentEvent> _queue =
            Channel.CreateBounded<AppointmentEvent>(new BoundedChannelOptions(500) { FullMode = BoundedChannelFullMode.DropOldest });

        public void Enqueue(AppointmentEvent appointmentEvent) => _queue.Writer.TryWrite(appointmentEvent);

        public IAsyncEnumerable<AppointmentEvent> ReadAllAsync(CancellationToken cancellationToken) =>
            _queue.Reader.ReadAllAsync(cancellationToken);
    }

    public class N8nWebhookSender : BackgroundService
    {
        public const string HttpClientName = "n8n";

        private readonly AppointmentNotifier _notifier;
        private readonly IHttpClientFactory _http;
        private readonly IConfiguration _config;
        private readonly ILogger<N8nWebhookSender> _logger;

        public N8nWebhookSender(AppointmentNotifier notifier, IHttpClientFactory http, IConfiguration config, ILogger<N8nWebhookSender> logger)
        {
            _notifier = notifier;
            _http = http;
            _config = config;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            await foreach (var appointmentEvent in _notifier.ReadAllAsync(stoppingToken))
            {
                var url = _config["N8n:AppointmentWebhookUrl"];
                if (string.IsNullOrWhiteSpace(url))
                    continue;

                try
                {
                    var client = _http.CreateClient(HttpClientName);
                    using var content = JsonContent.Create(appointmentEvent);
                    await content.LoadIntoBufferAsync(stoppingToken);
                    using var response = await client.PostAsync(url, content, stoppingToken);
                    if (!response.IsSuccessStatusCode)
                        _logger.LogWarning("n8n answered {StatusCode} to {Event} for appointment {AppointmentId}",
                            (int)response.StatusCode, appointmentEvent.Event, appointmentEvent.AppointmentId);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogWarning(ex, "Could not send {Event} for appointment {AppointmentId} to n8n",
                        appointmentEvent.Event, appointmentEvent.AppointmentId);
                }
            }
        }
    }
}
