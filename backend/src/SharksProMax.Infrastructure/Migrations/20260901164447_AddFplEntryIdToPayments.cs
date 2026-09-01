using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SharksProMax.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddFplEntryIdToPayments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "FplEntryId",
                table: "Payments",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "FplEntryId",
                table: "Payments");
        }
    }
}
