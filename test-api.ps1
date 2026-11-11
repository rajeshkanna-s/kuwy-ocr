$files = @(
  @{ Path = 'test-files\aadhar_sample.txt'; Type = 'AADHAR_CARD' },
  @{ Path = 'test-files\pan_sample.txt'; Type = 'PAN_CARD' },
  @{ Path = 'test-files\rc_sample.txt'; Type = 'RC_COPY' },
  @{ Path = 'test-files\voter_sample.txt'; Type = 'VOTER_ID' },
  @{ Path = 'test-files\passport_sample.txt'; Type = 'PASSPORT' },
  @{ Path = 'test-files\licence_sample.txt'; Type = 'LICENCE_COPY' },
  @{ Path = 'test-files\invoice.txt'; Type = 'INVOICE_BILL' },
  @{ Path = 'test-files\do_copy_sample.txt'; Type = 'DO_COPY' }
)

foreach ($f in $files) {
    Write-Host "=================================================="
    Write-Host "Testing Upload for: $($f.Type)"
    Write-Host "=================================================="
    
    $uploadJson = & curl.exe -s -X POST -F "file=@$($f.Path)" -F "documentType=$($f.Type)" -F "language=eng" -H "X-Client-Source: REST_API" http://localhost:8085/api/documents
    $uploadObj = $uploadJson | ConvertFrom-Json
    $docId = $uploadObj.id
    Write-Host "Document ID created: $docId"

    Start-Sleep -Milliseconds 600

    $resultJson = & curl.exe -s -H "X-Client-Source: REST_API" "http://localhost:8085/api/documents/$docId/result"
    $resultObj = $resultJson | ConvertFrom-Json
    Write-Host "Status: $($resultObj.status)"
    Write-Host "Document Type: $($resultObj.documentType)"
    Write-Host "Extracted Standardized Fields:"
    $resultObj.extractedFields | ConvertTo-Json -Depth 3 | Write-Host
    Write-Host ""
}
