$ErrorActionPreference = "Stop"
$BaseUri = "http://localhost:8080"

function Assert-Status {
  param(
    [string]$Name,
    [scriptblock]$Action,
    [int]$ExpectedStatus
  )
  try {
    $null = & $Action
    if ($ExpectedStatus -ne 200) {
      throw "[$Name] Diharapkan status $ExpectedStatus, tetapi berhasil (200)."
    }
    Write-Host "[PASS] $Name -> 200" -ForegroundColor Green
  } catch {
    $code = $null
    if ($_.Exception -and $_.Exception.Response) {
      $code = [int]$_.Exception.Response.StatusCode
    }
    if ($code -eq $ExpectedStatus) {
      Write-Host "[PASS] $Name -> $code" -ForegroundColor Green
    } else {
      throw "[$Name] Diharapkan status $ExpectedStatus, tetapi mendapat $code. Detail: $($_.ErrorDetails.Message)"
    }
  }
}

$budiToken = (Invoke-RestMethod -Method Post -Uri "$BaseUri/auth/login" `
  -ContentType "application/json" `
  -Body '{"username":"budi","password":"rahasia123"}').data.token

$adminToken = (Invoke-RestMethod -Method Post -Uri "$BaseUri/auth/login" `
  -ContentType "application/json" `
  -Body '{"username":"admin","password":"rahasia123"}').data.token

Assert-Status "GET /products" { Invoke-RestMethod -Uri "$BaseUri/products" } 200
Assert-Status "GET /reviews/product/1" { Invoke-RestMethod -Uri "$BaseUri/reviews/product/1" } 200
Assert-Status "GET /unknown-route" { Invoke-RestMethod -Uri "$BaseUri/unknown-route" } 404
Assert-Status "GET /orders/user/1 tanpa token" { Invoke-RestMethod -Uri "$BaseUri/orders/user/1" } 401

Assert-Status "Budi POST /reviews milik user 2" {
  Invoke-RestMethod -Method Post -Uri "$BaseUri/reviews" `
    -Headers @{ Authorization = "Bearer $budiToken" } `
    -ContentType "application/json" `
    -Body '{"user_id":2,"product_id":1,"rating":5,"comment":"Uji"}'
} 403

Assert-Status "Budi GET /orders/user/2" {
  Invoke-RestMethod -Uri "$BaseUri/orders/user/2" `
    -Headers @{ Authorization = "Bearer $budiToken" }
} 403

Assert-Status "Budi POST /products (bukan admin)" {
  Invoke-RestMethod -Method Post -Uri "$BaseUri/products" `
    -Headers @{ Authorization = "Bearer $budiToken" } `
    -ContentType "application/json" `
    -Body '{"name":"Produk Uji","price":10000,"stock":5}'
} 403

Assert-Status "Budi GET /orders/user/1" {
  Invoke-RestMethod -Uri "$BaseUri/orders/user/1" `
    -Headers @{ Authorization = "Bearer $budiToken" }
} 200

Assert-Status "Admin GET /orders/user/2" {
  Invoke-RestMethod -Uri "$BaseUri/orders/user/2" `
    -Headers @{ Authorization = "Bearer $adminToken" }
} 200
