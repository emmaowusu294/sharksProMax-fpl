using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SharksProMax.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPaymentIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Payments_Gameweek",
                table: "Payments");

            migrationBuilder.CreateIndex(
                name: "IX_Payments_FplEntryId",
                table: "Payments",
                column: "FplEntryId");

            migrationBuilder.CreateIndex(
                name: "IX_Payments_Gameweek_Status",
                table: "Payments",
                columns: new[] { "Gameweek", "Status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Payments_FplEntryId",
                table: "Payments");

            migrationBuilder.DropIndex(
                name: "IX_Payments_Gameweek_Status",
                table: "Payments");

            migrationBuilder.CreateIndex(
                name: "IX_Payments_Gameweek",
                table: "Payments",
                column: "Gameweek");
        }
    }
}
