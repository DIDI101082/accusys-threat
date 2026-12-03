import { NextResponse } from 'next/server'

// Script embebido directamente para evitar problemas con rutas de archivo en Vercel
const INSTALL_SCRIPT = `# ============================================================
#  Accusys Server Agent - Instalador
#  Uso: irm https://accusys-threat.vercel.app/api/install | iex
# ============================================================

$ApiUrl       = "https://accusys-threat.vercel.app/api/server-report"
$ApiKey       = "Accusys2024SecretKey!"
$IntervalHours = 1
$InstallDir   = "C:\\Program Files\\Accusys\\Agent"
$ScriptPath   = "$InstallDir\\accusys-server-report.ps1"
$TaskName     = "Accusys Server Report"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Accusys Server Agent - Instalador" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "ERROR: Ejecutar como Administrador." -ForegroundColor Red
    exit 1
}

# --- 1. Crear directorio ---
Write-Host "[1/4] Creando directorio de instalacion..." -ForegroundColor Yellow
if (-not (Test-Path $InstallDir)) {
    New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
}
Write-Host "      $InstallDir" -ForegroundColor Gray

# --- 2. Escribir el script del agente ---
Write-Host "[2/4] Instalando agente..." -ForegroundColor Yellow

@'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ApiUrl = "https://accusys-threat.vercel.app/api/server-report"
$ApiKey = "Accusys2024SecretKey!"

$hostname = $env:COMPUTERNAME
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.*"
} | Select-Object -First 1).IPAddress

$os = Get-CimInstance Win32_OperatingSystem

$softwareList = @(
    Get-ItemProperty "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName } | Select-Object -ExpandProperty DisplayName
    Get-ItemProperty "HKLM:\\Software\\Wow6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName } | Select-Object -ExpandProperty DisplayName
) | Sort-Object -Unique

$hotfixes = @(
    Get-CimInstance -ClassName Win32_QuickFixEngineering -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty HotFixID
)

$payload = @{
    hostname   = $hostname
    ip         = $ip
    os_name    = $os.Caption
    os_version = $os.Version
    os_build   = $os.BuildNumber
    software   = $softwareList
    hotfixes   = $hotfixes
} | ConvertTo-Json -Depth 5

try {
    $response = Invoke-RestMethod -Uri $ApiUrl -Method POST -Body $payload \`
        -ContentType "application/json" -Headers @{ "x-api-key" = $ApiKey }
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] OK - $hostname enviado"
} catch {
    Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] ERROR - $($_.Exception.Message)"
}
'@ | Out-File -FilePath $ScriptPath -Encoding UTF8 -Force

Write-Host "      $ScriptPath" -ForegroundColor Gray

# --- 3. Crear tarea programada ---
Write-Host "[3/4] Programando tarea (cada $IntervalHours hora/s)..." -ForegroundColor Yellow

$existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($existing) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "      Tarea anterior eliminada" -ForegroundColor Gray
}

$action = New-ScheduledTaskAction \`
    -Execute "powershell.exe" \`
    -Argument "-ExecutionPolicy Bypass -NonInteractive -WindowStyle Hidden -File \`"$ScriptPath\`""

$trigger = New-ScheduledTaskTrigger \`
    -RepetitionInterval (New-TimeSpan -Hours $IntervalHours) \`
    -Once -At (Get-Date)

$settings = New-ScheduledTaskSettingsSet \`
    -ExecutionTimeLimit (New-TimeSpan -Minutes 10) \`
    -StartWhenAvailable \`
    -RunOnlyIfNetworkAvailable

$principal = New-ScheduledTaskPrincipal \`
    -UserId "SYSTEM" \`
    -LogonType ServiceAccount \`
    -RunLevel Highest

Register-ScheduledTask \`
    -TaskName $TaskName \`
    -Action $action \`
    -Trigger $trigger \`
    -Settings $settings \`
    -Principal $principal \`
    -Description "Accusys Threat Intel - Reporte de inventario" | Out-Null

Write-Host "      Tarea registrada como SYSTEM" -ForegroundColor Gray

# --- 4. Primer reporte ---
Write-Host "[4/4] Ejecutando primer reporte..." -ForegroundColor Yellow
& powershell.exe -ExecutionPolicy Bypass -File $ScriptPath

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Instalacion completada!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Agente : $ScriptPath" -ForegroundColor White
Write-Host "  Tarea  : $TaskName (cada $IntervalHours hora/s)" -ForegroundColor White
Write-Host "  Panel  : https://accusys-threat.vercel.app/servidores" -ForegroundColor Cyan
Write-Host ""
`

export const dynamic = 'force-dynamic'

export async function GET() {
  return new NextResponse(INSTALL_SCRIPT, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
