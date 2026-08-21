using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PCAW_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class CategoryController : ControllerBase
    {
        private readonly ICategoryAppService _categoryAppService;

        public CategoryController(ICategoryAppService categoryAppService)
        {
            _categoryAppService = categoryAppService;
        }

        [HttpGet]
        public async Task<ResponseValue<List<CategoryDto>>> GetCustomCategories()
        {
            var supabaseUserId = GetSupabaseUserId();
            var categories = await _categoryAppService.GetCustomCategoriesAsync(supabaseUserId);

            return new ResponseValue<List<CategoryDto>>
            {
                Status = StatusReponse.Success,
                Message = "Lấy danh sách loại tuỳ chỉnh thành công.",
                Content = categories,
            };
        }

        [HttpPut]
        public async Task<ResponseValue<List<CategoryDto>>> SaveCustomCategories(
            [FromBody] List<CategoryDto> categories
        )
        {
            var supabaseUserId = GetSupabaseUserId();
            var saved = await _categoryAppService.SaveCustomCategoriesAsync(supabaseUserId, categories);

            return new ResponseValue<List<CategoryDto>>
            {
                Status = StatusReponse.Success,
                Message = "Đã lưu loại tuỳ chỉnh.",
                Content = saved,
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
