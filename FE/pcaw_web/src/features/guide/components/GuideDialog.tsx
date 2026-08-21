'use client'

import { useState, type ReactNode, type SyntheticEvent } from 'react'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import IconButton from '@mui/material/IconButton'
import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import Tabs from '@mui/material/Tabs'
import Tab from '@mui/material/Tab'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Avatar from '@mui/material/Avatar'
import Paper from '@mui/material/Paper'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import Accordion from '@mui/material/Accordion'
import AccordionSummary from '@mui/material/AccordionSummary'
import AccordionDetails from '@mui/material/AccordionDetails'
import Alert from '@mui/material/Alert'
import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import PhoneIphoneOutlinedIcon from '@mui/icons-material/PhoneIphoneOutlined'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import AppLogo from '@/components/icons/AppLogo'

interface GuideDialogProps {
    open: boolean
    onClose: () => void
}

function Step({ index, title, children }: { index: number; title: string; children: ReactNode }) {
    return (
        <Stack direction="row" spacing={1.5}>
            <Avatar
                sx={{
                    width: 28,
                    height: 28,
                    fontSize: 14,
                    fontWeight: 700,
                    bgcolor: 'primary.main',
                    flexShrink: 0,
                }}
            >
                {index}
            </Avatar>
            <Box sx={{ pt: 0.3 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                    {children}
                </Typography>
            </Box>
        </Stack>
    )
}

function ExampleChip({ label }: { label: string }) {
    return (
        <Chip
            label={label}
            size="small"
            variant="outlined"
            sx={{ fontFamily: 'monospace', fontWeight: 500, height: 'auto', py: 0.5, '& .MuiChip-label': { whiteSpace: 'normal', display: 'block' } }}
        />
    )
}

function SectionTitle({ children }: { children: ReactNode }) {
    return (
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
            {children}
        </Typography>
    )
}

interface TabPanelProps {
    value: number
    index: number
    children: ReactNode
}

function TabPanel({ value, index, children }: TabPanelProps) {
    if (value !== index) return null
    return <Box sx={{ py: 2.5 }}>{children}</Box>
}

export default function GuideDialog({ open, onClose }: GuideDialogProps) {
    const [tab, setTab] = useState(0)

    const handleTabChange = (_e: SyntheticEvent, value: number) => setTab(value)

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" scroll="paper">
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pr: 6 }}>
                <AppLogo height={22} />
                <Typography variant="h6" component="span" sx={{ fontWeight: 700 }}>
                    Hướng dẫn sử dụng
                </Typography>
                <IconButton onClick={onClose} sx={{ position: 'absolute', right: 12, top: 12 }}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
                <Tabs value={tab} onChange={handleTabChange} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile>
                    <Tab icon={<InfoOutlinedIcon fontSize="small" />} iconPosition="start" label="Tổng quan" sx={{ minHeight: 48, textTransform: 'none' }} />
                    <Tab icon={<ForumOutlinedIcon fontSize="small" />} iconPosition="start" label="Dùng qua Discord" sx={{ minHeight: 48, textTransform: 'none' }} />
                    <Tab icon={<CalendarMonthOutlinedIcon fontSize="small" />} iconPosition="start" label="Quản lý trên Web" sx={{ minHeight: 48, textTransform: 'none' }} />
                    <Tab icon={<TableChartOutlinedIcon fontSize="small" />} iconPosition="start" label="Google Sheet" sx={{ minHeight: 48, textTransform: 'none' }} />
                    <Tab icon={<PhoneIphoneOutlinedIcon fontSize="small" />} iconPosition="start" label="Đồng bộ iPhone" sx={{ minHeight: 48, textTransform: 'none' }} />
                </Tabs>
            </Box>

            <DialogContent dividers sx={{ minHeight: 420 }}>
                {/* Tổng quan */}
                <TabPanel value={tab} index={0}>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                        PCAW (Personal Calendar Assistant Web) giúp bạn quản lý lịch cá nhân bằng cách nhắn tin
                        tự nhiên cho bot Discord, thao tác trực tiếp trên web, hoặc nhập liệu hàng loạt qua Google
                        Sheet — tất cả đều tự động đồng bộ về đúng một nơi: Google Calendar của chính bạn.
                    </Typography>

                    <Stack spacing={2}>
                        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                                <ForumOutlinedIcon color="primary" />
                                <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        Bot Discord
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        Nhắn tin tự nhiên (tiếng Việt) để tạo, sửa, xoá lịch và xem thống kê thời
                                        gian — không cần nhớ cú pháp lệnh.
                                    </Typography>
                                </Box>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                                <CalendarMonthOutlinedIcon color="primary" />
                                <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        Quản lý lịch trên Web
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        Xem theo lưới ngày/tuần/tháng hoặc danh sách, tạo/sửa/xoá sự kiện trực
                                        tiếp bằng form, phân loại theo màu.
                                    </Typography>
                                </Box>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                                <TableChartOutlinedIcon color="primary" />
                                <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        Google Sheet
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        Tạo sheet theo mẫu (Deadline/Học/Họp) hoặc tự chọn cột, điền dữ liệu hàng
                                        loạt rồi bấm Đồng bộ để tạo/cập nhật nhiều sự kiện cùng lúc.
                                    </Typography>
                                </Box>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                                <PhoneIphoneOutlinedIcon color="primary" />
                                <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        Xem trên iPhone
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        Vì mọi sự kiện đều lưu vào Google Calendar thật của bạn, chỉ cần đồng bộ
                                        Google Calendar vào app Lịch của iPhone là thấy ngay — xem tab &quot;Đồng
                                        bộ iPhone&quot; để biết cách làm.
                                    </Typography>
                                </Box>
                            </Stack>
                        </Paper>
                    </Stack>

                    <Alert severity="info" sx={{ mt: 2.5 }}>
                        Bạn có thể mở lại hướng dẫn này bất cứ lúc nào bằng nút &quot;Hướng dẫn sử dụng&quot; trên
                        thanh menu.
                    </Alert>
                </TabPanel>

                {/* Discord */}
                <TabPanel value={tab} index={1}>
                    <SectionTitle>Kết nối Discord</SectionTitle>
                    <Stack spacing={2} sx={{ mb: 3 }}>
                        <Step index={1} title="Mở menu tài khoản">
                            Bấm vào avatar/email của bạn ở góc phải trên cùng của trang web.
                        </Step>
                        <Step index={2} title="Kết nối Discord">
                            Trong phần &quot;Discord&quot;, bấm nút &quot;Kết nối&quot; và đăng nhập bằng tài
                            khoản Discord bạn muốn dùng với bot.
                        </Step>
                        <Step index={3} title="Nhắn tin riêng (DM) cho bot">
                            Sau khi kết nối, tìm bot PCAW trong danh sách bạn bè/server chung và nhắn tin trực
                            tiếp (DM) — không cần mời bot vào server riêng.
                        </Step>
                    </Stack>

                    <SectionTitle>Tạo lịch bằng câu nói tự nhiên</SectionTitle>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        Chỉ cần nhắn như đang nói chuyện với người thật, bot sẽ tự nhận diện tiêu đề, thời gian và
                        loại lịch. Một số ví dụ:
                    </Typography>
                    <Stack spacing={1} sx={{ mb: 2 }}>
                        <ExampleChip label="Họp nhóm đồ án 9h sáng mai tại phòng A1" />
                        <ExampleChip label="Deadline nộp báo cáo lúc 23h59 ngày 30/8" />
                        <ExampleChip label="Lịch học Toán cao cấp thứ 3 hàng tuần 7h-9h, từ 1/9 đến 31/12" />
                        <ExampleChip label="Nhắc tôi đi khám răng 2h chiều thứ 6 này" />
                    </Stack>
                    <Alert severity="info" sx={{ mb: 3 }}>
                        Nếu tin nhắn có nhiều sự kiện cùng lúc hoặc nội dung hơi rối, bot sẽ tóm tắt lại và hỏi
                        xác nhận trước khi tạo — bạn chỉ cần trả lời &quot;có&quot; để tạo hoặc &quot;không&quot;
                        để huỷ.
                    </Alert>

                    <SectionTitle>Sửa và xoá lịch</SectionTitle>
                    <Stack spacing={1} sx={{ mb: 3 }}>
                        <ExampleChip label="Đổi giờ họp nhóm sang 10h sáng mai" />
                        <ExampleChip label="Xoá lịch deadline báo cáo ngày 30/8" />
                    </Stack>

                    <SectionTitle>Xem lịch và thống kê</SectionTitle>
                    <Typography variant="body2" color="text.secondary">
                        Hỏi bot những câu như &quot;tuần này tôi có lịch gì&quot; hoặc &quot;thống kê thời gian
                        tháng này&quot; để xem tổng hợp thời gian theo từng loại lịch (Deadline, Học, Họp, hoặc
                        loại tuỳ chỉnh bạn tự đặt).
                    </Typography>
                </TabPanel>

                {/* Web */}
                <TabPanel value={tab} index={2}>
                    <SectionTitle>Trang Quản lý lịch</SectionTitle>
                    <Stack spacing={2} sx={{ mb: 3 }}>
                        <Step index={1} title="Mở trang Quản lý lịch">
                            Bấm nút &quot;Quản lý lịch&quot; trên thanh menu chính (hoặc icon lịch ở phiên bản di
                            động).
                        </Step>
                        <Step index={2} title="Chọn kiểu xem">
                            Chuyển qua lại giữa xem theo lưới ngày/tuần/tháng và xem theo danh sách, tuỳ vào bạn
                            muốn nhìn tổng quan hay xem chi tiết từng sự kiện.
                        </Step>
                        <Step index={3} title="Tạo sự kiện mới">
                            Bấm vào một ô trống trên lưới hoặc nút tạo mới, điền tiêu đề, thời gian, loại lịch
                            (mỗi loại có một màu riêng để dễ phân biệt).
                        </Step>
                        <Step index={4} title="Sửa hoặc xoá">
                            Bấm vào một sự kiện đã có để mở form chỉnh sửa, hoặc chọn xoá nếu không cần nữa.
                        </Step>
                    </Stack>

                    <SectionTitle>Loại lịch (danh mục)</SectionTitle>
                    <Typography variant="body2" color="text.secondary">
                        Ngoài 3 loại có sẵn (Deadline, Học, Họp), bạn có thể tạo thêm loại lịch riêng với tên và
                        màu tuỳ chọn. Các loại tuỳ chỉnh này cũng được bot Discord và Google Sheet nhận diện,
                        dùng chung xuyên suốt cả hệ thống.
                    </Typography>
                </TabPanel>

                {/* Google Sheet */}
                <TabPanel value={tab} index={3}>
                    <SectionTitle>Tạo và đồng bộ sheet</SectionTitle>
                    <Stack spacing={2} sx={{ mb: 3 }}>
                        <Step index={1} title="Mở trang Google Sheet">
                            Bấm nút &quot;Google Sheet&quot; trên thanh menu chính.
                        </Step>
                        <Step index={2} title="Tạo sheet mới">
                            Bấm &quot;Tạo sheet mới&quot;, chọn loại lịch — nếu chọn Deadline/Học/Họp thì sheet sẽ
                            tự có sẵn đúng các cột phù hợp; nếu chọn loại khác, bạn tự chọn những cột muốn có.
                            Đặt tên cho sheet rồi bấm Tạo.
                        </Step>
                        <Step index={3} title="Mở file trên Google Drive của bạn">
                            Hệ thống tạo file trực tiếp trên Drive của chính bạn (không phải của PCAW), bấm biểu
                            tượng mở file để bắt đầu nhập dữ liệu.
                        </Step>
                        <Step index={4} title="Điền dữ liệu">
                            Mỗi dòng là một sự kiện. Điền đúng theo các cột tiêu đề có sẵn — bạn có thể sắp xếp
                            lại thứ tự cột hoặc ẩn bớt cột thoải mái, hệ thống luôn đọc theo tên cột chứ không
                            theo vị trí cột.
                        </Step>
                        <Step index={5} title="Bấm Đồng bộ">
                            Quay lại trang Google Sheet trên web, bấm nút &quot;Đồng bộ&quot; ở dòng sheet tương
                            ứng để tạo/cập nhật hàng loạt sự kiện lên Calendar. Đồng bộ là thao tác thủ công —
                            bấm lại bất cứ khi nào bạn thêm/sửa dữ liệu trong sheet.
                        </Step>
                    </Stack>

                    <Alert severity="warning">
                        Không đổi tên các ô tiêu đề cột (dòng đầu tiên) — hệ thống dựa vào đúng tên cột để biết
                        cột nào là tiêu đề, ngày giờ, v.v. Google Sheets cũng sẽ cảnh báo nếu bạn cố sửa dòng
                        này.
                    </Alert>
                </TabPanel>

                {/* iPhone */}
                <TabPanel value={tab} index={4}>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                        Mọi sự kiện tạo qua Discord, web hay Google Sheet đều được lưu thẳng vào Google Calendar
                        thật của bạn. Vì vậy, chỉ cần đồng bộ Google Calendar vào app Lịch của iPhone là mọi lịch
                        sẽ tự hiện ra — không cần cài thêm gì từ PCAW. Có 2 cách:
                    </Typography>

                    <Accordion defaultExpanded disableGutters sx={{ mb: 1.5, borderRadius: 2, '&:before': { display: 'none' } }} variant="outlined">
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                                <Chip label="Khuyên dùng" color="success" size="small" />
                                <Typography sx={{ fontWeight: 700 }}>
                                    Cách 1 — Thêm tài khoản Google vào app Lịch (đồng bộ 2 chiều, gần như tức thì)
                                </Typography>
                            </Stack>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Stack spacing={2}>
                                <Step index={1} title="Mở Cài đặt (Settings)">
                                    Trên iPhone, mở app &quot;Cài đặt&quot;.
                                </Step>
                                <Step index={2} title="Vào mục Lịch (Calendar)">
                                    Cuộn xuống chọn &quot;Lịch&quot; (Calendar) → &quot;Tài khoản&quot; (Accounts).
                                </Step>
                                <Step index={3} title="Thêm tài khoản">
                                    Chọn &quot;Thêm tài khoản&quot; (Add Account) → chọn &quot;Google&quot;.
                                </Step>
                                <Step index={4} title="Đăng nhập đúng tài khoản Google">
                                    Đăng nhập bằng đúng tài khoản Google mà bạn đã liên kết với PCAW (xem lại
                                    trong menu tài khoản trên web nếu không nhớ).
                                </Step>
                                <Step index={5} title="Bật đồng bộ Lịch">
                                    Sau khi đăng nhập, bật công tắc &quot;Lịch&quot; (Calendars) trong danh sách
                                    dữ liệu cần đồng bộ (có thể tắt bớt Danh bạ/Mail nếu chỉ muốn đồng bộ lịch).
                                </Step>
                                <Step index={6} title="Mở app Lịch để xem">
                                    Mở app &quot;Lịch&quot; có sẵn trên iPhone — các sự kiện sẽ tự hiện ra. Bạn
                                    cũng có thể cài thêm app &quot;Google Calendar&quot; từ App Store nếu muốn
                                    giao diện giống hệt bản web.
                                </Step>
                            </Stack>
                            <Alert severity="success" sx={{ mt: 2 }}>
                                Ưu điểm: đồng bộ 2 chiều, gần như ngay lập tức — sửa/xoá trên iPhone cũng tự cập
                                nhật lại Google Calendar và ngược lại.
                            </Alert>
                        </AccordionDetails>
                    </Accordion>

                    <Accordion disableGutters sx={{ borderRadius: 2, '&:before': { display: 'none' } }} variant="outlined">
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Typography sx={{ fontWeight: 700 }}>
                                Cách 2 — Subscribe bằng link (chỉ xem, không cần đăng nhập Google trên máy)
                            </Typography>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                Dùng khi bạn không muốn thêm tài khoản Google vào iPhone, chỉ cần xem lịch là đủ.
                            </Typography>
                            <Stack spacing={2}>
                                <Step index={1} title="Mở Google Calendar trên máy tính">
                                    Vào calendar.google.com bằng trình duyệt trên máy tính (hoặc điện thoại).
                                </Step>
                                <Step index={2} title="Vào cài đặt lịch">
                                    Ở cột trái, di chuột tới tên lịch của bạn → bấm dấu ba chấm → &quot;Cài đặt và
                                    chia sẻ&quot; (Settings and sharing).
                                </Step>
                                <Step index={3} title="Lấy link bí mật dạng iCal">
                                    Cuộn xuống mục &quot;Tích hợp lịch&quot; (Integrate calendar), copy đường dẫn
                                    ở ô &quot;Địa chỉ bí mật dạng iCal&quot; (Secret address in iCal format).
                                </Step>
                                <Step index={4} title="Thêm vào iPhone">
                                    Trên iPhone: Cài đặt → Lịch → Tài khoản → Thêm tài khoản → &quot;Khác&quot;
                                    (Other) → &quot;Thêm lịch đã đăng ký&quot; (Add Subscribed Calendar).
                                </Step>
                                <Step index={5} title="Dán link và lưu">
                                    Dán link vừa copy vào ô Server, bấm &quot;Tiếp theo&quot; rồi &quot;Lưu&quot;.
                                </Step>
                            </Stack>
                            <Alert severity="warning" sx={{ mt: 2 }}>
                                Nhược điểm: chỉ xem được (không sửa/xoá từ iPhone), và Apple có thể mất vài giờ để
                                cập nhật sự kiện mới — không phù hợp nếu bạn cần thấy lịch ngay lập tức.
                            </Alert>
                        </AccordionDetails>
                    </Accordion>

                    <Divider sx={{ my: 2.5 }} />
                    <Alert severity="info">
                        Link/địa chỉ bí mật ở Cách 2 cho phép bất kỳ ai có link đều xem được lịch của bạn — không
                        nên chia sẻ link này cho người khác.
                    </Alert>
                </TabPanel>
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 1.5 }}>
                <Button onClick={onClose} variant="contained">
                    Đã hiểu
                </Button>
            </DialogActions>
        </Dialog>
    )
}
