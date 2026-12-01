param(
    [uri]$ContentHubUrl = 'https://signal-desk-dam.sitecoresandbox.cloud',
    [string]$Manifest = (Join-Path $PSScriptRoot '../demo/asset-copies/asset-metadata.json'),
    [string]$File,
    [long]$InspectAssetId,
    [string]$Checkpoint,
    [switch]$ExistingOnly,
    [switch]$ProductCatalog,
    [switch]$Collections,
    [switch]$ProductPublicLinks,
    [string]$ProductSku
)

$ErrorActionPreference = 'Stop'
if ($ContentHubUrl.Scheme -ne 'https' -or $ContentHubUrl.AbsolutePath -ne '/' -or
    $ContentHubUrl.UserInfo -or $ContentHubUrl.Query -or $ContentHubUrl.Fragment) {
    throw 'Supply the HTTPS Content Hub origin without a path, credentials, or query.'
}
if ($File -and $InspectAssetId) { throw 'Choose an image to import or an asset ID to inspect.' }
if ($ProductSku -and (-not $ProductPublicLinks -or $ProductSku -cnotmatch '^SD-[A-Z0-9]+(-[A-Z0-9]+)*$')) {
    throw 'Supply an uppercase seed SKU with -ProductPublicLinks.'
}
$damSpecialModes = @($ProductCatalog, $Collections, $ProductPublicLinks) | Where-Object { $_ }
if (@($damSpecialModes).Count -gt 1 -or ($damSpecialModes -and ($File -or $InspectAssetId -or $ExistingOnly))) {
    throw 'Choose one operation: seed the product catalog, seed collections, create product public links, import photos, or inspect an asset.'
}
$damOrigin = $ContentHubUrl.GetLeftPart([UriPartial]::Authority)
$damManifest = (Resolve-Path -LiteralPath $Manifest).Path
if (-not $Checkpoint) {
    $damHash = [Security.Cryptography.SHA256]::Create()
    try {
        $damStateKey = [BitConverter]::ToString($damHash.ComputeHash(
            [Text.Encoding]::UTF8.GetBytes("$damOrigin|${damManifest}")
        )).Replace('-', '').Substring(0, 16).ToLowerInvariant()
    } finally {
        $damHash.Dispose()
    }
    $Checkpoint = Join-Path ([IO.Path]::GetTempPath()) "signal-desk-dam-$damStateKey.json"
}

$damNode = (Get-Command node).Source
do {
    $damClientId = (Read-Host 'Content Hub OAuth Client ID').Trim()
} until ($damClientId)
$damGrant = Read-Host 'Type P for username/password or press Enter for Client Credentials'
$damSecret = Read-Host 'OAuth client secret' -AsSecureString
$damForm = @{
    grant_type = 'client_credentials'
    client_id = $damClientId
    client_secret = [Net.NetworkCredential]::new('', $damSecret).Password
}

try {
    if ($damGrant -eq 'P') {
        $damForm.grant_type = 'password'
        $damForm.username = (Read-Host 'Content Hub username').Trim()
        $damPassword = Read-Host 'Content Hub password' -AsSecureString
        $damForm.password = [Net.NetworkCredential]::new('', $damPassword).Password
    }
    $damTokenRequest = @{
        Method = 'Post'
        Uri = "$damOrigin/oauth/token"
        MaximumRedirection = 0
        TimeoutSec = 30
        ContentType = 'application/x-www-form-urlencoded'
        Body = $damForm
    }
    try {
        $damToken = Invoke-RestMethod @damTokenRequest
    } catch {
        $damHttp = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'unavailable' }
        throw "Content Hub OAuth failed. HTTP $damHttp. Check the Client ID, secret, and grant."
    }
    if (-not $damToken.access_token) { throw 'Content Hub did not return an OAuth access token.' }
    $damForm.Clear()
    $damArgs = @((Join-Path $PSScriptRoot 'import-dam-assets.mjs'), $damOrigin, $damManifest, $Checkpoint)
    if ($File) { $damArgs += @('file', $File) }
    if ($InspectAssetId) { $damArgs += @('inspect', "$InspectAssetId") }
    if ($ProductCatalog) { $damArgs += @('products', '-') }
    elseif ($Collections) { $damArgs += @('collections', '-') }
    elseif ($ProductPublicLinks) {
        $damArgs += @('public-links', $(if ($ProductSku) { $ProductSku } else { '-' }))
    }
    elseif (-not $File -and -not $InspectAssetId) { $damArgs += @('batch', '-') }
    if ($ExistingOnly) { $damArgs += '--existing-only' }
    $damToken.access_token | & $damNode @damArgs
    if ($LASTEXITCODE -ne 0) { throw 'The Content Hub operation did not complete. See the message above.' }
} finally {
    $damForm.Clear()
    Remove-Variable damToken, damSecret, damPassword -ErrorAction SilentlyContinue
}
