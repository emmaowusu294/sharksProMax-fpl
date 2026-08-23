using System;
using System.Collections.Generic;
using System.Text;

namespace SharksProMax.Infrastructure.Notifications
{
    public class HubtelOptions
    {
        public string ClientId { get; set; } = string.Empty;
        public string ClientSecret { get; set; } = string.Empty;
        public string SenderId { get; set; } = string.Empty;

    }
}
