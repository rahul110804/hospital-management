$base = "http://localhost:5000"
$h = @{ "x-requested-with" = "medisync" }

# 1. Login
$login = Invoke-RestMethod -Method Post -Uri "$base/api/auth/login" -Headers $h -ContentType "application/json" -Body '{"email":"admin@medisync.com","password":"Admin@12345"}'
$token = $login.accessToken
Write-Host "TOKEN: $token"
$ah = @{ "x-requested-with" = "medisync"; "Authorization" = "Bearer $token" }

$ts = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
# 2. Create two orgs
$o1 = Invoke-RestMethod -Method Post -Uri "$base/api/admin/organizations" -Headers $ah -ContentType "application/json" -Body (@{name="City Hospital";slug="city-$ts"} | ConvertTo-Json)
$o2 = Invoke-RestMethod -Method Post -Uri "$base/api/admin/organizations" -Headers $ah -ContentType "application/json" -Body (@{name="Rural Clinic";slug="rural-$ts"} | ConvertTo-Json)
$org1 = $o1.organization.id; $org2 = $o2.organization.id
Write-Host "ORG1=$org1 ORG2=$org2"

# 3. Create branches
$b1 = Invoke-RestMethod -Method Post -Uri "$base/api/admin/branches" -Headers $ah -ContentType "application/json" -Body (@{organizationId=$org1;name="Main";code="MAIN"} | ConvertTo-Json)
$b2 = Invoke-RestMethod -Method Post -Uri "$base/api/admin/branches" -Headers $ah -ContentType "application/json" -Body (@{organizationId=$org2;name="Main";code="MAIN"} | ConvertTo-Json)
$br1 = $b1.branch.id; $br2 = $b2.branch.id
Write-Host "BR1=$br1 BR2=$br2"

# 4. Switch to Org1 (org only; admin branch linkage is separate)
Invoke-RestMethod -Method Post -Uri "$base/api/admin/context" -Headers $ah -ContentType "application/json" -Body (@{organizationId=$org1} | ConvertTo-Json) | Out-Null

# 5. Create patient in Org1
$pat = Invoke-RestMethod -Method Post -Uri "$base/api/admin/patients" -Headers $ah -ContentType "application/json" -Body (@{name="Test Patient";email="tp-$ts@city.com";password="Patient@12345";organizationId=$org1;branchId=$br1} | ConvertTo-Json)
$patientId = $pat.patient.id
Write-Host "PATIENT=$patientId"

# 6. Switch to Org2
Invoke-RestMethod -Method Post -Uri "$base/api/admin/context" -Headers $ah -ContentType "application/json" -Body (@{organizationId=$org2} | ConvertTo-Json) | Out-Null

# 7. Cross-tenant update attempt (expect 404)
try {
  Invoke-RestMethod -Method Put -Uri "$base/api/admin/patients/$patientId" -Headers $ah -ContentType "application/json" -Body '{"name":"Hacked"}' | Out-Null
  Write-Host "CROSS-TENANT UPDATE: UNEXPECTED SUCCESS (FAIL)"
} catch {
  Write-Host "CROSS-TENANT UPDATE: $($_.Exception.Response.StatusCode.value__) (expect 404)"
}

# 8. Fail-closed header test (expect 403)
try {
  Invoke-RestMethod -Method Get -Uri "$base/api/admin/patients" -Headers (@{"x-requested-with"="medisync";"Authorization"="Bearer $token";"x-organization-id"="00000000-0000-0000-0000-000000000000"}) | Out-Null
  Write-Host "BAD HEADER: UNEXPECTED SUCCESS (FAIL)"
} catch {
  Write-Host "BAD HEADER: $($_.Exception.Response.StatusCode.value__) (expect 403)"
}

# 9. Read scoping: patients in Org2 should NOT include the Org1 patient
$patients = Invoke-RestMethod -Method Get -Uri "$base/api/admin/patients" -Headers $ah
$found = $patients.patients | Where-Object { $_.id -eq $patientId }
if ($found) { Write-Host "READ SCOPING: LEAK (FAIL)" } else { Write-Host "READ SCOPING: OK (no leak)" }
