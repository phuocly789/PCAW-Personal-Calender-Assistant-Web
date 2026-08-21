export const CATEGORY_LABELS: Record<string, string> = {
    deadline: 'Deadline',
    hoc: 'Học',
    hop: 'Họp',
    khac: 'Khác',
}

// Bảng màu categorical đã qua kiểm định CVD (dataviz skill), 4 slot đầu, thứ tự cố định —
// không đổi thứ tự, không tự chọn màu theo cảm tính.
export const CATEGORY_CHART_COLORS: Record<string, string> = {
    deadline: '#2a78d6', // slot 1 — blue
    hoc: '#eb6834', // slot 2 — orange
    hop: '#1baf7a', // slot 3 — aqua
    khac: '#eda100', // slot 4 — yellow
}

export const UNCATEGORIZED_COLOR = '#898781' // muted ink — dùng cho category lạ/không rõ

// Màu Chip MUI (semantic) — dùng cho badge trong bảng/danh sách, khác với màu chart ở trên.
export const CATEGORY_CHIP_COLORS: Record<
    string,
    'error' | 'info' | 'primary' | 'default'
> = {
    deadline: 'error',
    hoc: 'info',
    hop: 'primary',
    khac: 'default',
}

// Màu trạng thái cố định (dataviz skill, palette.md) — không dùng chung với màu categorical.
export const STATUS_COLORS = {
    good: '#0ca30c',
    critical: '#d03b3b',
}

export const SOURCE_LABELS: Record<string, string> = {
    web: 'Web',
    discord: 'Discord',
    khac: 'Khác',
}

export const SOURCE_COLORS: Record<string, string> = {
    web: '#2a78d6',
    discord: '#5865f2',
    khac: UNCATEGORIZED_COLOR,
}
