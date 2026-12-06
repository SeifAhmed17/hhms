using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HHMS.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class PhoneNumbersInInternationalFormat : Migration
    {
        /// <inheritdoc />
        // Saved numbers move to one format, +201001234567, with the same rules as PhoneFormatter.
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE PhoneNumbers SET Number = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(Number, ' ', ''), '-', ''), '(', ''), ')', ''), '.', '');
                UPDATE PhoneNumbers SET Number = '+' + SUBSTRING(Number, 3, 20) WHERE Number LIKE '00%';
                UPDATE PhoneNumbers SET Number = LEFT('+20' + SUBSTRING(Number, 2, 20), 20) WHERE Number LIKE '0%';
                UPDATE PhoneNumbers SET Number = '+20' + Number WHERE Number LIKE '1%' AND LEN(Number) = 10;
                UPDATE PhoneNumbers SET Number = LEFT('+' + Number, 20) WHERE Number NOT LIKE '+%' AND Number <> '';
                WITH Copies AS (SELECT ROW_NUMBER() OVER (PARTITION BY PersonId, Number ORDER BY Id) AS Copy FROM PhoneNumbers)
                DELETE FROM Copies WHERE Copy > 1;
                """);
        }

        // The old spellings are not kept, so there is nothing to undo.
        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
