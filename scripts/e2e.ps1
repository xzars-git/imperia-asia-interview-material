# End-to-end API test. Usage:
#   powershell -File scripts/e2e.ps1 -Base http://localhost:8080            (public routes only)
#   $env:E2E_ADMIN_PASSWORD='...'; powershell -File scripts/e2e.ps1 -Base ... (also admin routes)
#   add -Write to create a test lead and order, -RateLimit to check the 429 (run that one last).
param([string]$Base = 'http://localhost:8080', [switch]$Write, [switch]$RateLimit)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http
$cookies = New-Object System.Net.CookieContainer
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.CookieContainer = $cookies
$http = New-Object System.Net.Http.HttpClient($handler)
$http.DefaultRequestHeaders.UserAgent.ParseAdd('jeffer-e2e/1.0') # AWS WAF blocks requests with no User-Agent
$script:pass = 0; $script:failed = 0

function Call($method, $path, $body) {
  $req = New-Object System.Net.Http.HttpRequestMessage((New-Object System.Net.Http.HttpMethod $method), "$Base$path")
  if ($null -ne $body) {
    $json = if ($body -is [string]) { $body } else { $body | ConvertTo-Json -Depth 6 -Compress }
    $req.Content = New-Object System.Net.Http.StringContent($json, [Text.Encoding]::UTF8, 'application/json')
  }
  $res = $http.SendAsync($req).Result
  $text = $res.Content.ReadAsStringAsync().Result
  $data = $null; if ($text) { try { $data = $text | ConvertFrom-Json } catch {} }
  [pscustomobject]@{ Code = [int]$res.StatusCode; Data = $data; Text = $text }
}
function Check($name, $ok, $detail = '') {
  if ($ok) { $script:pass++; Write-Host "PASS  $name" -ForegroundColor Green }
  else { $script:failed++; Write-Host "FAIL  $name  $detail" -ForegroundColor Red }
}
function Arr($x) { if ($null -eq $x) { @() } else { @($x | ForEach-Object { $_ }) } }

Write-Host "== Public: $Base"
$r = Call GET '/api/products'
$packs = Arr $r.Data
Check 'GET products returns packs' ($r.Code -eq 200 -and $packs.Count -ge 1) "$($r.Code) $($r.Text)"
$sku = $packs[0].sku; $sku2 = $packs[-1].sku

$r = Call GET '/'
Check 'GET / serves the store' ($r.Code -eq 200 -and $r.Text -match '<div id="root">') "$($r.Code)"
$r = Call GET '/admin'
Check 'GET /admin serves the app (SPA fallback)' ($r.Code -eq 200 -and $r.Text -match '<div id="root">') "$($r.Code)"

$r = Call POST '/api/events' @{ sessionId = 'e2e'; event = 'page_view'; ctaId = ''; utmSource = 'e2e'; utmCampaign = 'e2e' }
Check 'POST event page_view -> 204' ($r.Code -eq 204) "$($r.Code)"
$r = Call POST '/api/events' @{ sessionId = 'e2e'; event = 'hack' }
Check 'POST unknown event -> 400' ($r.Code -eq 400) "$($r.Code)"

$r = Call POST '/api/orders' @{ items = @() ; full_name = 'x' }
Check 'Order with empty cart -> 400' ($r.Code -eq 400) "$($r.Code)"
$r = Call POST '/api/orders' @{ items = @(@{ sku = $sku; qty = 51 }); full_name = 'E2E'; whatsapp = '+971500000000'; emirate = 'Dubai'; address = 'Test street 1' }
Check 'Order with qty 51 -> 400' ($r.Code -eq 400) "$($r.Code)"
$r = Call POST '/api/orders' @{ items = @(@{ sku = 'NOPE-1'; qty = 1 }); full_name = 'E2E'; whatsapp = '+971500000000'; emirate = 'Dubai'; address = 'Test street 1' }
Check 'Order with unknown SKU -> 400' ($r.Code -eq 400) "$($r.Code)"
$r = Call POST '/api/orders' @{ items = @(@{ sku = $sku; qty = 1 }); full_name = 'E2E'; whatsapp = '12'; emirate = 'Dubai'; address = 'Test street 1' }
Check 'Order with bad phone -> 400' ($r.Code -eq 400) "$($r.Code)"
$r = Call POST '/api/orders' @{ items = @(@{ sku = $sku; qty = 1 }); full_name = 'E2E'; whatsapp = '+971500000000'; emirate = 'Mars'; address = 'Test street 1' }
Check 'Order with bad emirate -> 400' ($r.Code -eq 400) "$($r.Code)"
$r = Call POST '/api/leads' @{ full_name = 'E2E'; whatsapp = 'abc'; emirate = 'Dubai'; business_type = 'Other' }
Check 'Lead with bad phone -> 400' ($r.Code -eq 400) "$($r.Code)"

$r = Call GET '/api/admin/orders'
Check 'Admin orders without login -> 401' ($r.Code -eq 401) "$($r.Code)"
$r = Call POST '/api/admin/login' @{ password = 'definitely-wrong-e2e' }
Check 'Login with wrong password -> 401' ($r.Code -eq 401) "$($r.Code)"

$ref = $null
if ($Write) {
  Write-Host '== Writes (test data named "E2E test")'
  $r = Call POST '/api/leads' @{ full_name = 'E2E test (mark LOST)'; whatsapp = '+971500000001'; emirate = 'Dubai'; business_type = 'Other'; utm_source = 'e2e' }
  Check 'POST valid lead -> 201' ($r.Code -eq 201) "$($r.Code) $($r.Text)"
  $p1 = $packs | Where-Object sku -eq $sku; $p2 = $packs | Where-Object sku -eq $sku2
  $expect = 2 * $p1.price_fils + $p2.price_fils; if ($sku -eq $sku2) { $expect = 3 * $p1.price_fils }
  $r = Call POST '/api/orders' @{ items = @(@{ sku = $sku; qty = 2 }, @{ sku = $sku2; qty = 1 }); total_fils = 1; full_name = 'E2E test (cancel me)'; whatsapp = '+971500000002'; emirate = 'Dubai'; address = 'Test street 1, flat 1'; note = 'e2e'; utm_source = 'e2e' }
  Check 'POST valid 2-line order -> 201' ($r.Code -eq 201 -and $r.Data.ref -match '^JD-[0-9A-F]{6}$') "$($r.Code) $($r.Text)"
  Check 'Order total computed by server (client total ignored)' ($r.Data.total_fils -eq $expect) "got $($r.Data.total_fils) want $expect"
  $ref = $r.Data.ref
}

$pw = $env:E2E_ADMIN_PASSWORD
if ($pw) {
  Write-Host '== Admin'
  $r = Call POST '/api/admin/login' @{ password = $pw }
  Check 'Login -> 200 + cookie' ($r.Code -eq 200 -and $cookies.GetCookies([Uri]"$Base/api/admin/").Count -ge 1) "$($r.Code)"

  $r = Call GET '/api/admin/dashboard?days=7&factor=1.8'
  Check 'Dashboard -> 200 with series' ($r.Code -eq 200 -and (Arr $r.Data.series).Count -eq 7 -and $r.Data.projection.factor -eq 1.8) "$($r.Code)"
  $rev0 = $r.Data.revenue_fils
  $r = Call GET '/api/admin/dashboard?days=999&factor=99'
  Check 'Dashboard clamps bad params' ($r.Code -eq 200 -and $r.Data.days -eq 7 -and $r.Data.projection.factor -eq 1) "$($r.Text)"

  $r = Call GET '/api/admin/orders'
  $orders = Arr $r.Data
  Check 'List orders -> 200' ($r.Code -eq 200) "$($r.Code)"
  $o = if ($ref) { $orders | Where-Object ref -eq $ref } else { $null }
  if ($ref) {
    Check 'New order is in the log with its items' ($o -and (Arr $o.items).Count -ge 1 -and $o.status -eq 'NEW') ''
    $id = [Uri]::EscapeDataString($o.id)
    $r = Call PATCH "/api/admin/orders/$id" @{ status = 'CONFIRMED' }
    Check 'Order -> CONFIRMED' ($r.Code -eq 200) "$($r.Code)"
    $r = Call PATCH "/api/admin/orders/$id" @{ status = 'SHIPPED??' }
    Check 'Order bad status -> 400' ($r.Code -eq 400) "$($r.Code)"
    $r = Call PATCH "/api/admin/orders/$id" @{ status = 'CANCELLED' }
    Check 'Order -> CANCELLED' ($r.Code -eq 200) "$($r.Code)"
    $r = Call GET '/api/admin/dashboard?days=7'
    Check 'Cancelled order leaves revenue' ($r.Data.revenue_fils -eq $rev0 - $o.total_fils) "before $rev0 after $($r.Data.revenue_fils) order $($o.total_fils)"
  }
  $r = Call PATCH '/api/admin/orders/2000-01-01T00%3A00%3A00.000Z_000000' @{ status = 'CONFIRMED' }
  Check 'Unknown order -> 404' ($r.Code -eq 404) "$($r.Code)"

  $r = Call GET '/api/admin/leads'
  $leads = Arr $r.Data
  Check 'List leads -> 200' ($r.Code -eq 200) "$($r.Code)"
  $l = $leads | Where-Object full_name -like 'E2E test*' | Select-Object -First 1
  if ($l) {
    $r = Call PATCH "/api/admin/leads/$([Uri]::EscapeDataString($l.id))" @{ status = 'LOST'; notes = 'e2e test' }
    Check 'Lead -> LOST with note' ($r.Code -eq 200) "$($r.Code)"
  }

  $r = Call GET '/api/admin/products'
  $all = Arr $r.Data
  Check 'Admin products -> 200' ($r.Code -eq 200 -and $all.Count -ge $packs.Count) "$($r.Code)"
  $t = $all | Where-Object sku -eq $sku2
  $bad = @{ name = $t.name; bottle_count = $t.bottle_count; price_fils = $t.price_fils; compare_at_fils = $t.price_fils; perks = @($t.perks); active = $true; sort_order = $t.sort_order }
  $r = Call PUT "/api/admin/products/$sku2" $bad
  Check 'Product with was-price <= price -> 400' ($r.Code -eq 400) "$($r.Code)"
  $orig = @{ name = $t.name; bottle_count = $t.bottle_count; price_fils = $t.price_fils; compare_at_fils = $t.compare_at_fils; badge = $t.badge; perks = @($t.perks); active = $t.active; sort_order = $t.sort_order }
  $hidden = $orig.Clone(); $hidden.active = $false
  $r = Call PUT "/api/admin/products/$sku2" $hidden
  Check "Hide $sku2 -> 200" ($r.Code -eq 200) "$($r.Code) $($r.Text)"
  $pub = Arr (Call GET '/api/products').Data
  Check 'Hidden pack gone from store, others stay' (-not ($pub | Where-Object sku -eq $sku2) -and $pub.Count -eq $packs.Count - 1) "$($pub.sku -join ',')"
  $r = Call PUT "/api/admin/products/$sku2" $orig
  Check "Restore $sku2 -> 200" ($r.Code -eq 200) "$($r.Code)"
  $pub = Arr (Call GET '/api/products').Data
  Check 'Store back to all packs' ($pub.Count -eq $packs.Count) "$($pub.sku -join ',')"

  $r = Call POST '/api/admin/logout' @{}
  $r2 = Call GET '/api/admin/orders'
  Check 'Logout -> admin locked again' ($r.Code -eq 200 -and $r2.Code -eq 401) "$($r.Code)/$($r2.Code)"
}

if ($RateLimit) {
  $codes = 1..35 | ForEach-Object { (Call POST '/api/events' @{ event = 'hack' }).Code }
  Check 'Rate limit: 429 after 30 POSTs/min' ($codes -contains 429) "$($codes -join ',')"
}

Write-Host "`n$script:pass passed, $script:failed failed"
if ($script:failed) { exit 1 }
