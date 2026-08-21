using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PCAW_API.Model.Sheet;

namespace PCAW_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SheetController : ControllerBase
    {
        private readonly IGoogleSheetService _googleSheetService;

        public SheetController(IGoogleSheetService googleSheetService)
        {
            _googleSheetService = googleSheetService;
        }

        [HttpGet]
        public async Task<ResponseValue<List<SheetLinkInfo>>> GetLinkedSheets()
        {
            var supabaseUserId = GetSupabaseUserId();
            var sheets = await _googleSheetService.GetLinkedSheetsAsync(supabaseUserId);

            return new ResponseValue<List<SheetLinkInfo>>
            {
                Status = StatusReponse.Success,
                Message = "Lấy danh sách sheet đã liên kết thành công.",
                Content = sheets,
            };
        }

        [HttpPost]
        public async Task<ResponseValue<SheetLinkInfo>> CreateSheet([FromBody] CreateSheetRequest request)
        {
            var supabaseUserId = GetSupabaseUserId();
            var sheet = await _googleSheetService.CreateSheetAsync(
                supabaseUserId,
                request.Category,
                request.CategoryLabel,
                request.Columns,
                request.SheetName
            );

            return new ResponseValue<SheetLinkInfo>
            {
                Status = StatusReponse.Success,
                Message = "Đã tạo sheet mới trên Google Drive của bạn.",
                Content = sheet,
            };
        }

        [HttpPost("{id}/sync")]
        public async Task<ResponseValue<SheetSyncResult>> SyncSheet(string id)
        {
            var supabaseUserId = GetSupabaseUserId();
            var result = await _googleSheetService.SyncSheetAsync(supabaseUserId, id);

            return new ResponseValue<SheetSyncResult>
            {
                Status = StatusReponse.Success,
                Message = $"Đã tạo {result.Created}, cập nhật {result.Updated} sự kiện.",
                Content = result,
            };
        }

        [HttpDelete("{id}")]
        public async Task<ResponseValue<object>> RemoveSheetLink(string id)
        {
            var supabaseUserId = GetSupabaseUserId();
            await _googleSheetService.RemoveSheetLinkAsync(supabaseUserId, id);

            return new ResponseValue<object>
            {
                Status = StatusReponse.Success,
                Message = "Đã bỏ liên kết sheet (file gốc trên Drive của bạn không bị xoá).",
                Content = null,
            };
        }

        private Guid GetSupabaseUserId()
        {
            var supabaseUserId = User.FindFirst("sub")?.Value;
            if (string.IsNullOrEmpty(supabaseUserId))
            {
                throw new UnauthorizedException("Bạn chưa đăng nhập.");
            }

            return Guid.Parse(supabaseUserId);
        }
    }
}
