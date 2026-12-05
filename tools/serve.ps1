# serve.ps1 — petit serveur web local pour Com'On.
# Facultatif : l'application fonctionne aussi en ouvrant index.html directement.
# Utile pour tester dans les mêmes conditions qu'une mise en ligne.
#
#   powershell -ExecutionPolicy Bypass -File tools\serve.ps1
#   puis ouvrir http://localhost:8100/

param(
  [int]$Port = 8100,
  [string]$Root = (Join-Path $PSScriptRoot '..')
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath $Root).Path

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.md'   = 'text/plain; charset=utf-8'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.woff2'= 'font/woff2'
  '.pdf'  = 'application/pdf'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Com'On : http://localhost:$Port/"
Write-Host "Racine  : $Root"

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()

    # Chaque requête est isolée : une requête mal formée ne doit pas
    # arrêter le serveur (une réponse HEAD, par exemple, n'a pas de corps).
    try {
      $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      if ($rel -eq '/') { $rel = '/index.html' }
      $isHead = ($ctx.Request.HttpMethod -eq 'HEAD')

      $candidate = Join-Path $Root ($rel.TrimStart('/').Replace('/', '\'))
      $full = $null
      try { $full = (Resolve-Path -LiteralPath $candidate -ErrorAction Stop).Path } catch { $full = $null }

      $ok = $false
      if ($full -and $full.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
        if (Test-Path -LiteralPath $full -PathType Leaf) { $ok = $true }
      }

      if ($ok) {
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        if ($mime.ContainsKey($ext)) {
          $ctx.Response.ContentType = $mime[$ext]
        } else {
          $ctx.Response.ContentType = 'application/octet-stream'
        }
        $bytes = [System.IO.File]::ReadAllBytes($full)
        $ctx.Response.ContentLength64 = $bytes.Length
        if (-not $isHead) { $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length) }
        Write-Host "200 $rel"
      } else {
        $ctx.Response.StatusCode = 404
        $ctx.Response.ContentType = 'text/plain; charset=utf-8'
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("404 - $rel")
        $ctx.Response.ContentLength64 = $bytes.Length
        if (-not $isHead) { $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length) }
        Write-Host "404 $rel"
      }
    }
    catch {
      Write-Host "erreur : $($_.Exception.Message)"
    }
    finally {
      try { $ctx.Response.OutputStream.Close() } catch { }
    }
  }
}
finally {
  $listener.Stop()
  $listener.Close()
}
