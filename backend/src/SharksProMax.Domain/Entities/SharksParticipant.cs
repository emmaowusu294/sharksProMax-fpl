using System;
using System.Collections.Generic;
using System.Text;

namespace SharksProMax.Domain.Entities
{
    public class SharksParticipant
    {
        public Guid Id { get; set; }

        public int FplEntryId { get; set; }

        public DateTimeOffset CreatedAt { get; set; }
    }
}
