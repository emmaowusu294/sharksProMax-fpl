using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SharksProMax.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSavedPitches : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SavedPlayers",
                columns: table => new
                {
                    Season = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false),
                    Gameweek = table.Column<int>(type: "integer", nullable: false),
                    PlayerId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Club = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    ClubCode = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false),
                    Role = table.Column<int>(type: "integer", nullable: false),
                    Points = table.Column<int>(type: "integer", nullable: false),
                    Matches = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedPlayers", x => new { x.Season, x.Gameweek, x.PlayerId });
                });

            migrationBuilder.CreateTable(
                name: "SavedTeams",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Season = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false),
                    Gameweek = table.Column<int>(type: "integer", nullable: false),
                    ParticipantId = table.Column<Guid>(type: "uuid", nullable: false),
                    Chip = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    TransferCost = table.Column<int>(type: "integer", nullable: false),
                    SavedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedTeams", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SavedTeams_SharksParticipants_ParticipantId",
                        column: x => x.ParticipantId,
                        principalTable: "SharksParticipants",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "SavedPicks",
                columns: table => new
                {
                    TeamId = table.Column<Guid>(type: "uuid", nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false),
                    PlayerId = table.Column<int>(type: "integer", nullable: false),
                    IsCaptain = table.Column<bool>(type: "boolean", nullable: false),
                    IsViceCaptain = table.Column<bool>(type: "boolean", nullable: false),
                    Multiplier = table.Column<int>(type: "integer", nullable: false),
                    CameInForId = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavedPicks", x => new { x.TeamId, x.Position });
                    table.ForeignKey(
                        name: "FK_SavedPicks_SavedTeams_TeamId",
                        column: x => x.TeamId,
                        principalTable: "SavedTeams",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SavedTeams_ParticipantId",
                table: "SavedTeams",
                column: "ParticipantId");

            migrationBuilder.CreateIndex(
                name: "IX_SavedTeams_Season_Gameweek_ParticipantId",
                table: "SavedTeams",
                columns: new[] { "Season", "Gameweek", "ParticipantId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SavedPicks");

            migrationBuilder.DropTable(
                name: "SavedPlayers");

            migrationBuilder.DropTable(
                name: "SavedTeams");
        }
    }
}
