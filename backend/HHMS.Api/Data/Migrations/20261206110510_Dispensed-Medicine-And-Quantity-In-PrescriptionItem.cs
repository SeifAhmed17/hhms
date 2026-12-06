using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HHMS.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class DispensedMedicineAndQuantityInPrescriptionItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DispensedMedicineId",
                table: "PrescriptionItems",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DispensedQuantity",
                table: "PrescriptionItems",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_PrescriptionItems_DispensedMedicineId",
                table: "PrescriptionItems",
                column: "DispensedMedicineId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_PrescriptionItems_DispensedQuantity",
                table: "PrescriptionItems",
                sql: "[DispensedQuantity] >= 0");

            migrationBuilder.AddForeignKey(
                name: "FK_PrescriptionItems_Medicines_DispensedMedicineId",
                table: "PrescriptionItems",
                column: "DispensedMedicineId",
                principalTable: "Medicines",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            // Prescriptions dispensed before this change were always given in full.
            migrationBuilder.Sql(
                """
                UPDATE pi
                SET pi.DispensedMedicineId = pi.MedicineId, pi.DispensedQuantity = pi.Quantity
                FROM PrescriptionItems pi
                JOIN Prescriptions p ON p.Id = pi.PrescriptionId
                WHERE p.PrescriptionStatus = 2;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PrescriptionItems_Medicines_DispensedMedicineId",
                table: "PrescriptionItems");

            migrationBuilder.DropIndex(
                name: "IX_PrescriptionItems_DispensedMedicineId",
                table: "PrescriptionItems");

            migrationBuilder.DropCheckConstraint(
                name: "CK_PrescriptionItems_DispensedQuantity",
                table: "PrescriptionItems");

            migrationBuilder.DropColumn(
                name: "DispensedMedicineId",
                table: "PrescriptionItems");

            migrationBuilder.DropColumn(
                name: "DispensedQuantity",
                table: "PrescriptionItems");
        }
    }
}
