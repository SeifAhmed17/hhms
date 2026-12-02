using HHMS.Api.DTOs;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/receipts")]
    [Authorize]
    public class ReceiptsController : ControllerBase
    {
        private readonly ReceiptService _receipts;

        public ReceiptsController(ReceiptService receipts)
        {
            _receipts = receipts;
        }

        [HttpPost("/api/v1/appointments/{appointmentId:guid}/receipt")]
        [Authorize(Roles = Roles.Receptionist)]
        public async Task<ActionResult<ReceiptDto>> Pay(Guid appointmentId, PayRequest req)
        {
            var receipt = await _receipts.PayAsync(appointmentId, User.RequireProfileId(), req);
            return CreatedAtAction(nameof(GetById), new { id = receipt.Id }, receipt);
        }

        [HttpGet("mine")]
        [Authorize(Roles = Roles.Patient)]
        public async Task<ActionResult<PagedResult<ReceiptDto>>> Mine([FromQuery] PageQuery query) =>
            await _receipts.GetMineAsync(User.RequireProfileId(), query);

        [HttpGet]
        [Authorize(Roles = Roles.Receptionist + "," + Roles.Admin)]
        public async Task<ActionResult<PagedResult<ReceiptDto>>> Search([FromQuery] ReceiptSearchQuery query) =>
            await _receipts.SearchAsync(query);

        [HttpGet("{id:guid}")]
        [Authorize(Roles = Roles.Patient + "," + Roles.Receptionist + "," + Roles.Admin)]
        public async Task<ActionResult<ReceiptDto>> GetById(Guid id)
        {
            Guid? onlyForPatientId = User.IsInRole(Roles.Patient) ? User.RequireProfileId() : null;
            return await _receipts.GetByIdAsync(id, onlyForPatientId);
        }
    }
}
