using HHMS.Api.DTOs;
using HHMS.Api.Models;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    /// <summary>
    /// Sign-up, login, "who am I" and password change. The controller only receives the request and
    /// sends the answer; the rules are in AuthService. Errors come back as AppException, see Middleware.
    /// </summary>
    [ApiController]
    [Route("api/v1/auth")]
    public class AuthController : ControllerBase
    {
        private readonly AuthService _auth;

        public AuthController(AuthService auth)
        {
            _auth = auth;
        }

        // POST /api/v1/auth/register
        [HttpPost("register")]
        [AllowAnonymous]
        public async Task<IActionResult> Register(RegisterRequest req)
        {
            await _auth.RegisterAsync(req);
            return StatusCode(StatusCodes.Status201Created);
        }

        // POST /api/v1/auth/login
        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<ActionResult<LoginResponse>> Login(LoginRequest req) =>
            await _auth.LoginAsync(req);

        // GET /api/v1/auth/me  (the frontend calls this on page reload to restore the session)
        [HttpGet("me")]
        [Authorize]
        public async Task<ActionResult<AuthUserDto>> Me() =>
            await _auth.GetMeAsync(User.GetUserId());

        // POST /api/v1/auth/change-password  (patients only, AUTH-07 / AUTH-08)
        [HttpPost("change-password")]
        [Authorize(Roles = nameof(EnUserType.Patient))]
        public async Task<IActionResult> ChangePassword(ChangePasswordRequest req)
        {
            await _auth.ChangePasswordAsync(User.GetUserId(), req);
            return NoContent();
        }
    }
}
