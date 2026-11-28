param(
  [string]$ProjectId = "udarakita-kelompok7-$(Get-Random -Minimum 100 -Maximum 999)",
  [string]$DisplayName = "UdaraKita Kelompok 7",
  [string]$Location = "asia-southeast1"
)

Write-Host "=== Setup Otomatis Firebase Realtime Database (UdaraKita Kelompok 7) ===" -ForegroundColor Green
Write-Host "1. Memeriksa sesi login Firebase CLI..."
firebase projects:list | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host "Sesi login Firebase CLI perlu diperbarui. Membuka halaman otentikasi Google..." -ForegroundColor Yellow
  firebase login --reauth
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Login Firebase gagal atau dibatalkan."
    exit 1
  }
}

Write-Host "2. Membuat proyek Firebase Spark (Gratis): $ProjectId ..."
firebase projects:create $ProjectId --display-name "$DisplayName"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Proyek mungkin sudah ada atau ID terpakai. Jalankan ulang dengan parameter -ProjectId <id-unik>." -ForegroundColor Yellow
  exit 1
}

Write-Host "3. Menetapkan proyek aktif (.firebaserc)..."
$rc = @{ projects = @{ default = $ProjectId } } | ConvertTo-Json -Depth 3
Set-Content -Path "$PSScriptRoot\.firebaserc" -Value $rc -Encoding UTF8

Write-Host "4. Membuat instance Realtime Database di region $Location (Singapura)..."
$dbInstance = "$ProjectId-default-rtdb"
firebase database:instances:create $dbInstance --project $ProjectId --location $Location

Write-Host "5. Menerapkan Security Rules tervalidasi (database.rules.json)..."
firebase deploy --only database --project $ProjectId

$dbUrl = "https://$dbInstance.$Location.firebasedatabase.app"
Write-Host ""
Write-Host "SELESAI! Firebase Realtime Database Anda siap digunakan." -ForegroundColor Green
Write-Host "Database URL : $dbUrl"
Write-Host "Path Node    : udarakita/device07"
Write-Host ""
Write-Host "Tempelkan Database URL di atas ke:"
Write-Host "  - Firmware/UdaraKitaWeb/Config.h  (FIREBASE_DB_URL)"
Write-Host "  - Web Dashboard 3D -> Tombol Cloud -> Database URL"
