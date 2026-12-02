using HHMS.Api.DTOs;
using HHMS.Api.Models;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/medicines")]
    public class MedicinesController : ControllerBase
    {
        private readonly MedicineService _medicines;

        public MedicinesController(MedicineService medicines)
        {
            _medicines = medicines;
        }

        // GET /api/v1/medicines?search=&inStockOnly=&lowStockOnly=&page=&pageSize=
        [HttpGet]
        [Authorize(Roles = $"{nameof(EnUserType.Doctor)},{nameof(EnUserType.Pharmacist)},{nameof(EnUserType.Admin)}")]
        public async Task<ActionResult<PagedResult<MedicineDto>>> Search(
            [FromQuery] string? search,
            [FromQuery] bool inStockOnly = false,
            [FromQuery] bool lowStockOnly = false,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
            await _medicines.SearchAsync(search, inStockOnly, lowStockOnly, page, pageSize);

        // POST /api/v1/medicines
        [HttpPost]
        [Authorize(Roles = $"{nameof(EnUserType.Pharmacist)},{nameof(EnUserType.Admin)}")]
        public async Task<ActionResult<MedicineDto>> Create(CreateMedicineRequest req)
        {
            var created = await _medicines.CreateAsync(req);
            return StatusCode(StatusCodes.Status201Created, created);
        }

        // PUT /api/v1/medicines/{id}
        [HttpPut("{id:guid}")]
        [Authorize(Roles = $"{nameof(EnUserType.Pharmacist)},{nameof(EnUserType.Admin)}")]
        public async Task<ActionResult<MedicineDto>> Update(Guid id, UpdateMedicineRequest req) =>
            await _medicines.UpdateAsync(id, req);
    }
}
