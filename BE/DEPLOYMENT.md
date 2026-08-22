# Deploy PCAW_API lên VPS

Chỉ có **một** thành phần cần deploy: `PCAW_API` (nó đã reference `PCAW_INFRASTRUCTURE` qua
project reference, và bot Discord chạy như background service ngay trong process này — không
có gì khác cần deploy riêng).

Luồng CI/CD: push lên `main` → GitHub Actions build Docker image → push lên GitHub Container
Registry (GHCR) → SSH vào VPS → ghi `.env` từ GitHub Secrets → `docker compose pull && up -d`.

## Trả lời câu hỏi cấu trúc thư mục trên VPS

Thói quen của bạn (3 mục riêng: docker-compose / nginx / source code) **lệch một chỗ** so với
cách mình làm — và mình cố tình lệch chỗ đó, không phải sơ suất:

- **docker-compose** — giữ nguyên, có mục riêng: `~/pcaw/docker-compose/`.
- **nginx** — cấu hình Nginx bắt buộc phải nằm ở `/etc/nginx/sites-available/` (đó là nơi
  daemon Nginx đọc, không tự chọn chỗ khác được), nhưng bạn vẫn có thể giữ 1 bản gốc trong
  `~/pcaw/nginx/` rồi symlink vào `/etc/nginx/sites-available/` để dễ quản lý/backup theo đúng
  thói quen 3-mục của bạn — mình có hướng dẫn bên dưới.
- **source code trên VPS** — **mình bỏ mục này**, không copy source code lên VPS. Vì pipeline
  build Docker image ngay trên GitHub Actions rồi đẩy image đã build sẵn (không phải source)
  lên GHCR, VPS chỉ `docker pull` cái image có sẵn về chạy — không cần source, không cần SDK
  .NET, không cần `git clone` gì trên VPS cả.

Đây là cách làm **chuẩn/khuyến nghị hơn** khi đã có CI/CD, vì:
- VPS không cần cài .NET SDK, không cần build tooling — nhẹ và ít bề mặt tấn công hơn.
- Image build 1 lần duy nhất trên CI, test sao thì deploy y vậy — tránh kiểu "trên VPS build
  lại ra khác trên máy CI" do version SDK/cache lệch nhau.
- Deploy nhanh hơn (chỉ tải các layer đã nén, không phải build lại từ đầu mỗi lần).
- VPS không cần quyền truy cập repo/git credentials — ít rủi ro lộ source hơn.

Nếu bạn vẫn muốn có source code trên VPS (ví dụ để debug thủ công, chạy `dotnet` trực tiếp
không qua Docker khi cần) thì hoàn toàn có thể `git clone` thêm vào `~/pcaw/source/` — nhưng nó
sẽ không được pipeline này dùng tới, chỉ là bản để bạn tham khảo/debug tay.

## 1. Setup một lần trên VPS

Chạy trực tiếp trên VPS (user có quyền sudo):

```bash
# Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # cần logout/login lại sau lệnh này

# Nginx + Certbot
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx

# Mục docker-compose — nơi CI sẽ copy docker-compose.yml + ghi file .env vào mỗi lần deploy
mkdir -p ~/pcaw/docker-compose

# Mục nginx — bản gốc bạn tự quản lý, symlink sang chỗ Nginx thực sự đọc
mkdir -p ~/pcaw/nginx
```

Trỏ DNS: tạo **A record** cho `api.pcaw.lmp.id.vn` → IP public của VPS.

### Nginx + HTTPS

```bash
# copy file deploy/nginx/api.pcaw.lmp.id.vn.conf từ repo này lên VPS, ví dụ:
scp deploy/nginx/api.pcaw.lmp.id.vn.conf youruser@your-vps:~/pcaw/nginx/

ssh youruser@your-vps
sudo ln -s ~/pcaw/nginx/api.pcaw.lmp.id.vn.conf /etc/nginx/sites-available/api.pcaw.lmp.id.vn.conf
sudo ln -s /etc/nginx/sites-available/api.pcaw.lmp.id.vn.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# sau khi DNS đã trỏ xong và block HTTP trên trả lời được ở port 80:
sudo certbot --nginx -d api.pcaw.lmp.id.vn
```

Certbot sẽ tự sửa file trong `/etc/nginx/sites-available/` (chính là file symlink trỏ tới bản
gốc trong `~/pcaw/nginx/`) để thêm HTTPS + redirect + tự gia hạn — không cần làm gì thêm.

> Lưu ý: vì `/etc/nginx/sites-available/...` chỉ là symlink, Certbot sửa vào bản gốc trong
> `~/pcaw/nginx/` luôn — file trong repo (`deploy/nginx/...`) sẽ không tự cập nhật theo, coi đó
> chỉ là bản mẫu ban đầu.

### SSH key riêng cho GitHub Actions

Đừng dùng chung key cá nhân. Tạo key mới, chỉ lưu private key vào GitHub Secrets:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f pcaw_deploy_key -N ""
# thêm public key vào ~/.ssh/authorized_keys trên VPS (cho user dùng để deploy)
cat pcaw_deploy_key.pub >> ~/.ssh/authorized_keys   # chạy trên VPS
```

Nội dung file **private key** `pcaw_deploy_key` chính là giá trị secret `VPS_SSH_KEY` bên dưới.

### Token để VPS pull image từ GHCR

VPS cần token riêng để `docker pull` từ GHCR (khác với `GITHUB_TOKEN` của job CI — cái đó chỉ
sống trong lúc workflow chạy, không dùng được cho VPS):

GitHub → avatar góc phải → Settings → Developer settings → Personal access tokens → Tokens
(classic) → Generate new token → chỉ tick scope `read:packages` → giá trị này là secret
`GHCR_PULL_TOKEN`.

## 2. Danh sách GitHub Secrets cần khai báo

Repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Giá trị |
| --- | --- |
| `VPS_HOST` | IP hoặc hostname VPS |
| `VPS_USER` | User SSH trên VPS |
| `VPS_SSH_PORT` | Port SSH (thường là `22`) |
| `VPS_SSH_KEY` | Private key vừa tạo ở trên (dán nguyên văn, kể cả dòng `BEGIN/END`) |
| `GHCR_PULL_TOKEN` | PAT scope `read:packages`, xem hướng dẫn ở trên |
| `DB_CONNECTION_STRING` | Trùng với `Supabase:ConnectionStrings:DefaultConnection` trong `appsettings.Development.json` |
| `SUPABASE_URL` | Trùng với `Supabase:Url` |
| `CORS_ALLOWED_ORIGIN` | `https://pcaw.lmp.id.vn` (domain frontend thật, không có dấu `/` cuối) |
| `DISCORD_BOT_TOKEN` | Trùng với `Discord:BotToken` |
| `DISCORD_GUILD_ID` | Trùng với `Discord:GuildId` |
| `GOOGLE_CLIENT_ID` | Trùng với `Google:ClientId` |
| `GOOGLE_CLIENT_SECRET` | Trùng với `Google:ClientSecret` |
| `ENCRYPTION_KEY` | **Phải trùng y hệt** `Encryption:Key` đang dùng ở local — xem cảnh báo bên dưới |
| `GEMINI_API_KEY` | Trùng với `Gemini:ApiKey` |
| `GEMINI_MODEL` | Trùng với `Gemini:Model` |

> **Cảnh báo `ENCRYPTION_KEY`**: key này dùng để mã hoá Google OAuth token lưu trong Supabase
> (DB dùng chung). Nếu production dùng key khác với key đã mã hoá các dòng dữ liệu hiện có,
> giải mã sẽ lỗi với những ai đã liên kết Google từ trước — họ phải huỷ liên kết rồi liên kết
> lại. Dùng đúng key cũ trừ khi bạn chấp nhận điều đó.

Không có secret nào bị commit vào repo — bước deploy chỉ tạo ra `~/pcaw/docker-compose/.env`
**trên VPS**, mỗi lần deploy lại ghi đè lại.

## 3. Deploy lần đầu

1. Xác nhận đã khai báo đủ secrets ở trên.
2. Push 1 commit đụng vào `BE/` trên `main` (hoặc vào tab Actions → Deploy Backend → Run
   workflow để chạy tay).
3. Theo dõi Actions: job `build-and-push` build & push image; job `deploy` copy
   `docker-compose.yml`, ghi `.env`, chạy `docker compose up -d`.
4. Trên VPS: `docker compose -f ~/pcaw/docker-compose/docker-compose.yml ps` phải thấy
   `pcaw-api` ở trạng thái `Up`.
5. `curl -s http://127.0.0.1:5095/swagger/index.html` trên VPS phải trả về HTML.
6. Sau khi Nginx + Certbot đã setup xong (mục 1), `https://api.pcaw.lmp.id.vn/swagger` phải mở
   được từ bên ngoài.

## 4. Sau khi API đã live

- Cập nhật env production của frontend: `NEXT_PUBLIC_DOTNET_API_URL=https://api.pcaw.lmp.id.vn/api`.
- Kiểm tra lại `CORS_ALLOWED_ORIGIN` khớp chính xác domain frontend thật (đúng scheme + host,
  không có `/` cuối) — sai chỗ này request từ browser sẽ fail âm thầm do lỗi CORS, không phải
  lỗi 4xx/5xx rõ ràng nên dễ mất công tìm.
- OAuth redirect của Google/Discord đi qua Supabase và frontend, không đụng tới domain API này
  nên không cần đổi gì ở Discord Developer Portal / Google Cloud Console.

## 5. Rollback

Mỗi image cũng được push kèm tag theo commit SHA (`ghcr.io/phuocly789/pcaw-api:<sha>`), không
chỉ `:latest`. Rollback thủ công trên VPS:

```bash
cd ~/pcaw/docker-compose
docker pull ghcr.io/phuocly789/pcaw-api:<sha-cu>
docker run -d --name pcaw-api --env-file .env -p 127.0.0.1:5095:8080 \
  ghcr.io/phuocly789/pcaw-api:<sha-cu>
# nhớ dừng/xoá container do compose quản lý trước để tránh đụng tên
```

Đơn giản nhất thường là revert lại commit lỗi trên `main`, để CI tự deploy lại `:latest`.
