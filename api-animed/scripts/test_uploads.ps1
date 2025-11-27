<#
Script de testes de upload para API de veterinários.
Antes de rodar, atualize as variáveis abaixo: `BaseUrl`, `AdminIdToken`, `NonAdminIdToken`, e caminhos dos arquivos.
Uso: execute no PowerShell: `pwsh .\scripts\test_uploads.ps1` ou `.	est_uploads.ps1` se já estiver no diretório `api-animed`.
#>

param(
    [string]$BaseUrl = "http://10.0.0.10:3333/api",
    [int]$VetId = 1,
    [string]$AdminIdToken = "<ADMIN_ID_TOKEN>",
    [string]$NonAdminIdToken = "<NON_ADMIN_ID_TOKEN>",
    [string]$FileOk = "C:\temp\small.jpg",
    [string]$FileBadExt = "C:\temp\file.txt",
    [string]$FileTooBig = "C:\temp\big.jpg"
)

function Test-Upload {
    param(
        [string]$FilePath,
        [string]$Token,
        [string]$Label
    )

    Write-Host "\n=== Testando: $Label ==="
    if (-not (Test-Path $FilePath)) {
        Write-Host "Arquivo não encontrado: $FilePath" -ForegroundColor Yellow
        return
    }

    $url = "$BaseUrl/veterinarios/$VetId/avatar"

    # Usa curl.exe para multipart (PowerShell tem alias curl -> Invoke-WebRequest)
    $cmd = "curl -i -X POST '$url' -H 'Authorization: Bearer $Token' -F 'avatar=@$FilePath'"
    Write-Host "Comando: $cmd"
    iex $cmd
}

function Test-ValidUpload {
    Test-Upload -FilePath $FileOk -Token $AdminIdToken -Label "Upload válido (admin)"
}

function Test-InvalidExtension {
    Test-Upload -FilePath $FileBadExt -Token $AdminIdToken -Label "Upload com extensão inválida (admin)"
}

function Test-TooBig {
    Test-Upload -FilePath $FileTooBig -Token $AdminIdToken -Label "Upload arquivo muito grande (admin)"
}

function Test-NonAdminForbidden {
    Test-Upload -FilePath $FileOk -Token $NonAdminIdToken -Label "Upload com token de usuário não-admin (deve falhar)"
}

function Test-Collision {
    Write-Host "\n=== Testando colisão de nomes (enviando mesmo arquivo duas vezes) ==="
    Test-Upload -FilePath $FileOk -Token $AdminIdToken -Label "Upload 1"
    Test-Upload -FilePath $FileOk -Token $AdminIdToken -Label "Upload 2"
    Write-Host "Verifique a resposta do servidor e a pasta 'uploads/' para confirmar nomes diferentes (uuid)."
}

function Get-Vet {
    $url = "$BaseUrl/veterinarios/$VetId"
    Write-Host "\nGET $url"
    curl -s "$url" | ConvertFrom-Json | ConvertTo-Json -Depth 5
}

Write-Host "Script de testes de upload - verifique/edite variáveis no topo do arquivo antes de rodar." -ForegroundColor Cyan
Write-Host "BaseUrl: $BaseUrl, VetId: $VetId" -ForegroundColor Cyan

# Execução interativa sugerida:
Write-Host "\n1) Teste upload válido (admin)" -ForegroundColor Green
Test-ValidUpload

Write-Host "\n2) Teste extensão inválida" -ForegroundColor Green
Test-InvalidExtension

Write-Host "\n3) Teste arquivo muito grande" -ForegroundColor Green
Test-TooBig

Write-Host "\n4) Teste com token de usuário não-admin (deve falhar com 401/403)" -ForegroundColor Green
Test-NonAdminForbidden

Write-Host "\n5) Teste colisão de nomes (mesmo arquivo duas vezes)" -ForegroundColor Green
Test-Collision

Write-Host "\n6) Obter veterinário para ver campo 'avatar' retornado" -ForegroundColor Green
Get-Vet

Write-Host "\nTeste concluído. Confira a pasta 'uploads/' e a resposta do GET para validar resultados." -ForegroundColor Cyan
