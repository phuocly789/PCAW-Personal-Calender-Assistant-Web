export const BUILT_IN_TEMPLATE_CATEGORIES = ['deadline', 'hoc', 'hop']

// Khớp với SheetFieldTypes ở backend (GoogleSheetService.cs) — dùng cho sheet không phải 1
// trong 3 mẫu cố định. "title" và "date" luôn có sẵn, không cho bỏ chọn.
export const SHEET_FIELD_OPTIONS: { key: string; label: string; required?: boolean }[] = [
    { key: 'title', label: 'Tiêu đề', required: true },
    { key: 'date', label: 'Ngày', required: true },
    { key: 'startTime', label: 'Giờ bắt đầu' },
    { key: 'endTime', label: 'Giờ kết thúc' },
    { key: 'description', label: 'Mô tả' },
    { key: 'location', label: 'Địa điểm/Link' },
    { key: 'attendees', label: 'Email người tham gia' },
    { key: 'reminderMinutes', label: 'Nhắc trước (phút)' },
]
