using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SharksProMax.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddNotifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PushPhones",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Endpoint = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    PublicKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Secret = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    FplEntryId = table.Column<int>(type: "integer", nullable: true),
                    IsAdmin = table.Column<bool>(type: "boolean", nullable: false),
                    WantsDeadline = table.Column<bool>(type: "boolean", nullable: false),
                    WantsYoureIn = table.Column<bool>(type: "boolean", nullable: false),
                    WantsTeamsOpen = table.Column<bool>(type: "boolean", nullable: false),
                    WantsFirstPlace = table.Column<bool>(type: "boolean", nullable: false),
                    WantsWinner = table.Column<bool>(type: "boolean", nullable: false),
                    WantsAdminNews = table.Column<bool>(type: "boolean", nullable: false),
                    Stories = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PushPhones", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PushSent",
                columns: table => new
                {
                    PhoneId = table.Column<Guid>(type: "uuid", nullable: false),
                    Message = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Kind = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    FplEntryId = table.Column<int>(type: "integer", nullable: true),
                    SentAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PushSent", x => new { x.PhoneId, x.Message });
                });

            migrationBuilder.CreateIndex(
                name: "IX_PushPhones_Endpoint",
                table: "PushPhones",
                column: "Endpoint",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PushSent_FplEntryId",
                table: "PushSent",
                column: "FplEntryId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PushPhones");

            migrationBuilder.DropTable(
                name: "PushSent");
        }
    }
}
