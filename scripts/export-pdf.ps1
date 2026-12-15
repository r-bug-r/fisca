param(
    [string]$DocxPath = "docs\academic\CS26111_Fisca_Documentation.docx",
    [string]$PdfPath = "docs\academic\CS26111_Fisca_Documentation.pdf"
)

$ErrorActionPreference = "Stop"
$absDocx = (Resolve-Path $DocxPath).Path
$absPdf = if ([System.IO.Path]::IsPathRooted($PdfPath)) {
    $PdfPath
} else {
    [System.IO.Path]::GetFullPath((Join-Path (Get-Location).Path $PdfPath))
}
$pdfDir = [System.IO.Path]::GetDirectoryName($absPdf)
if (-not (Test-Path $pdfDir)) {
    New-Item -ItemType Directory -Force -Path $pdfDir | Out-Null
}

$word = $null
$doc = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $doc = $word.Documents.Open($absDocx, $false, $true)
    $doc.Repaginate()
    $doc.Fields.Update() | Out-Null
    foreach ($sec in $doc.Sections) {
        foreach ($idx in 1..3) {
            $hdr = $sec.Headers.Item($idx)
            if ($hdr.Exists) { $hdr.Range.Fields.Update() | Out-Null }
            $ftr = $sec.Footers.Item($idx)
            if ($ftr.Exists) { $ftr.Range.Fields.Update() | Out-Null }
        }
    }
    $doc.Repaginate()
    $pageCount = $doc.ComputeStatistics(2) # wdStatisticPages
    # 17 = wdFormatPDF; CreateBookmarks = 1 (wdExportCreateHeadingBookmarks)
    $doc.ExportAsFixedFormat($absPdf, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1, $true, $true, $false)
    Write-Host "[ok] Exported $absPdf ($pageCount pages)"
} finally {
    if ($doc -ne $null) {
        $doc.Close([ref]$false)
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($doc) | Out-Null
    }
    if ($word -ne $null) {
        $word.Quit()
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
