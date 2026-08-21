using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PCAW_INFRASTRUCTURE.Data;

//using PCAW_API.Models;

namespace PCAW_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly PCAWContext _context;
        private readonly IAuthService _authService;
        private readonly IGoogleTokenService _googleTokenService;

        public AuthController(
            PCAWContext context,
            IAuthService authService,
            IGoogleTokenService googleTokenService
        )
        {
            _context = context;
            _authService = authService;
            _googleTokenService = googleTokenService;
        }

        [HttpPost("google-sync")]
        public async Task<ResponseValue<IActionResult>> GoogleSync(
            [FromBody] GoogleSyncRequest request
        )
        {
            if (request == null || string.IsNullOrEmpty(request.AccessToken))
            {
                throw new BadRequestException("Yêu cầu không hợp lệ. Vui lòng cung cấp access token.");
            }

            var result = await _authService.GoogleSyncRequest(request);

            if (
                result is ObjectResult objectResult
                && objectResult.StatusCode == StatusCodes.Status500InternalServerError
            )
            {
                throw new Exception(
                    objectResult.Value?.ToString() ?? "Đã xảy ra lỗi trong quá trình đồng bộ hóa."
                );
            }

            return new ResponseValue<IActionResult>()
            {
                Status = "Success",
                Message = "Đồng bộ hóa thành công.",
                Content = result,
            };
        }

        [Authorize]
        [HttpPost("discord-sync")]
        public async Task<ResponseValue<IActionResult>> DiscordSync(
            [FromBody] DiscordSyncRequest request
        )
        {
            if (request == null || string.IsNullOrEmpty(request.AccessToken))
            {
                throw new BadRequestException("Yêu cầu không hợp lệ. Vui lòng thử lại,");
            }

            var jwtSupabaseUserId = User.FindFirst("sub")?.Value;
            if (
                string.IsNullOrEmpty(jwtSupabaseUserId)
                || !string.Equals(
                    jwtSupabaseUserId,
                    request.SupabaseUserId,
                    StringComparison.OrdinalIgnoreCase
                )
            )
            {
                throw new UnauthorizedException("Token không khớp với người dùng yêu cầu.");
            }

            var result = await _authService.DiscordSyncRequest(request);

            if (
                result is ObjectResult objectResult
                && objectResult.StatusCode == StatusCodes.Status500InternalServerError
            )
            {
                throw new Exception(
                    objectResult.Value?.ToString()
                        ?? "Đã xảy ra lỗi trong quá trình liên kết với Discord"
                );
            }

            return new ResponseValue<IActionResult>()
            {
                Status = "Success",
                Message = "Kết Nối Discord Thành Công",
                Content = result,
            };
        }

        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> Me()
        {
            var supabaseUserId = User.FindFirst("sub")?.Value;

            if (string.IsNullOrEmpty(supabaseUserId))
            {
                return Unauthorized();
            }

            var user = await _context.Users.FirstOrDefaultAsync(u =>
                u.SupabaseUserId == Guid.Parse(supabaseUserId)
            );

            if (user == null)
            {
                return NotFound();
            }

            return Ok(user);
        }

        [Authorize]
        [HttpGet("google-token-status")]
        public async Task<IActionResult> GoogleTokenStatus()
        {
            var supabaseUserId = User.FindFirst("sub")?.Value;
            if (string.IsNullOrEmpty(supabaseUserId))
            {
                return Unauthorized();
            }

            var user = await _context
                .Users.Include(u => u.GoogleAccount)
                .FirstOrDefaultAsync(u => u.SupabaseUserId == Guid.Parse(supabaseUserId));

            if (user?.GoogleAccount == null)
            {
                return NotFound(new { Message = "Chưa liên kết tài khoản Google." });
            }

            try
            {
                await _googleTokenService.GetValidAccessTokenAsync(user.GoogleAccount.Id);
                return Ok(new { Valid = true });
            }
            catch (UnauthorizedException)
            {
                return Ok(new { Valid = false, Reason = "revoked" });
            }
        }
    }
}
