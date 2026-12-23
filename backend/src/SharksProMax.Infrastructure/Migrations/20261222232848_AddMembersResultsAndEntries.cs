using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SharksProMax.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMembersResultsAndEntries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ApprovedAt",
                table: "SharksParticipants",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "JoinedGameweek",
                table: "SharksParticipants",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "JoinedSeason",
                table: "SharksParticipants",
                type: "character varying(7)",
                maxLength: 7,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Name",
                table: "SharksParticipants",
                type: "character varying(150)",
                maxLength: 150,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "RemovedAt",
                table: "SharksParticipants",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "RequestedAt",
                table: "SharksParticipants",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "SharksParticipants",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "pending");

            migrationBuilder.AddColumn<string>(
                name: "TeamName",
                table: "SharksParticipants",
                type: "character varying(150)",
                maxLength: 150,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "GameweekEntries",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Season = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false),
                    Gameweek = table.Column<int>(type: "integer", nullable: false),
                    ParticipantId = table.Column<Guid>(type: "uuid", nullable: false),
                    MarkedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    RemovedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    ChangedLateAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GameweekEntries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_GameweekEntries_SharksParticipants_ParticipantId",
                        column: x => x.ParticipantId,
                        principalTable: "SharksParticipants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "GameweekResults",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Season = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false),
                    Gameweek = table.Column<int>(type: "integer", nullable: false),
                    Month = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ParticipantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Played = table.Column<bool>(type: "boolean", nullable: false),
                    FplPoints = table.Column<int>(type: "integer", nullable: false),
                    TransferCost = table.Column<int>(type: "integer", nullable: false),
                    TripleCaptainExtra = table.Column<int>(type: "integer", nullable: false),
                    BenchBoostPoints = table.Column<int>(type: "integer", nullable: false),
                    SharksPoints = table.Column<int>(type: "integer", nullable: false),
                    ChipUsed = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    CaptainName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    SavedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GameweekResults", x => x.Id);
                    table.ForeignKey(
                        name: "FK_GameweekResults_SharksParticipants_ParticipantId",
                        column: x => x.ParticipantId,
                        principalTable: "SharksParticipants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GameweekEntries_ParticipantId",
                table: "GameweekEntries",
                column: "ParticipantId");

            migrationBuilder.CreateIndex(
                name: "IX_GameweekEntries_Season_Gameweek_ParticipantId",
                table: "GameweekEntries",
                columns: new[] { "Season", "Gameweek", "ParticipantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_GameweekResults_ParticipantId",
                table: "GameweekResults",
                column: "ParticipantId");

            migrationBuilder.CreateIndex(
                name: "IX_GameweekResults_Season_Gameweek_ParticipantId",
                table: "GameweekResults",
                columns: new[] { "Season", "Gameweek", "ParticipantId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GameweekEntries");

            migrationBuilder.DropTable(
                name: "GameweekResults");

            migrationBuilder.DropColumn(
                name: "ApprovedAt",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "JoinedGameweek",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "JoinedSeason",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "Name",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "RemovedAt",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "RequestedAt",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "SharksParticipants");

            migrationBuilder.DropColumn(
                name: "TeamName",
                table: "SharksParticipants");
        }
    }
}
