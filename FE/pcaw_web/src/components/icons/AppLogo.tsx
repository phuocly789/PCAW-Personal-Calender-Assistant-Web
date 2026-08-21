interface AppLogoProps {
    height?: number
    style?: React.CSSProperties
    className?: string
}

// Wordmark "PCAW" cách điệu — vẽ tay toàn bộ, không dùng font mặc định.
// Badge "P": khung lịch (2 tai bấm phía trên) lồng chữ P — bụng chữ hoá thành mặt đồng hồ
// (kim + tâm màu ngọc). "CAW" vẽ nét khối đậm liền sau, chấm ngọc nhỏ điểm nhấn phía trên.
export default function AppLogo({ height = 32, style, className }: AppLogoProps) {
    const width = height * (136 / 40)

    return (
        <svg
            width={width}
            height={height}
            viewBox="0 0 136 40"
            style={style}
            className={className}
            xmlns="http://www.w3.org/2000/svg"
        >
            {/* Tai bấm lịch */}
            <rect x="9" y="0" width="4" height="9" rx="2" fill="#184f95" />
            <rect x="23" y="0" width="4" height="9" rx="2" fill="#184f95" />

            {/* Badge "P" — thân khung lịch */}
            <rect x="2" y="5" width="34" height="33" rx="8" fill="#2a78d6" />
            <rect x="10" y="12" width="5" height="20" rx="2.5" fill="#ffffff" />
            <circle cx="20.5" cy="18" r="6.5" fill="none" stroke="#ffffff" strokeWidth="4" />
            <line x1="20.5" y1="18" x2="20.5" y2="14.5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="20.5" y1="18" x2="23" y2="16" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="20.5" cy="18" r="1.4" fill="#1baf7a" />

            {/* "C" — cung khối đậm */}
            <path
                d="M62 12a10 10 0 1 0 0 16"
                fill="none"
                stroke="#0b0b0b"
                strokeWidth="6"
                strokeLinecap="round"
            />

            {/* "A" — hình khối tam giác cách điệu */}
            <path
                d="M70 30 L78 10 L86 30 M73.2 22 H82.8"
                fill="none"
                stroke="#0b0b0b"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />

            {/* "W" — nét gấp khối đậm */}
            <path
                d="M92 10 L96.5 30 L102 16 L107.5 30 L112 10"
                fill="none"
                stroke="#0b0b0b"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />

            {/* Chấm nhắc việc */}
            <circle cx="122" cy="10" r="3.5" fill="#1baf7a" />
        </svg>
    )
}
