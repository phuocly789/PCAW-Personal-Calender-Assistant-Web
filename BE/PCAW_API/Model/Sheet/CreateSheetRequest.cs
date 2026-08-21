namespace PCAW_API.Model.Sheet;

public class CreateSheetRequest
{
    public string Category { get; set; } = null!; // "deadline" | "hoc" | "hop" | key loại khác/tuỳ chỉnh
    public string? CategoryLabel { get; set; } // tên hiển thị — dùng khi Category không phải 1 trong 3 loại cố định
    public List<string>? Columns { get; set; } // các field muốn có trong sheet — chỉ áp dụng khi không phải 3 mẫu cố định
    public string? SheetName { get; set; } // tên file do người dùng đặt — bỏ trống thì dùng tên mặc định
}
