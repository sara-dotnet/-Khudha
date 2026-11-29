param(
    [string]$KhudhaBaseUrl = "https://khudha-prototype.runasp.net",
    [ValidateSet("Before", "After")][string]$Phase = "Before",
    [ValidateRange(1, 10)][int]$Runs = 3,
    [string]$OutputPath = ""
)

# Measures the actual first-task endpoint with isolated test cookies.
# Before the server update, this route can make real Gemini requests.
# Does not submit answers or change the current browser session.
$khudhaUrl = $KhudhaBaseUrl.TrimEnd('/')
$khudhaUri = [Uri]$khudhaUrl
if ($khudhaUri.Scheme -notin @('http', 'https')) { throw "Use an HTTP or HTTPS site URL." }
if ([string]::IsNullOrWhiteSpace($OutputPath)) {
    $khudhaStamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $OutputPath = Join-Path ([Environment]::GetFolderPath('UserProfile')) "Downloads\khudha-task-timing-$Phase-$khudhaStamp.csv"
}

$null = Invoke-RestMethod -Uri "$khudhaUrl/api/catalog" -TimeoutSec 120 -ErrorAction Stop
$khudhaRows = @()
for ($khudhaTrial = 1; $khudhaTrial -le $Runs; $khudhaTrial++) {
    Write-Host "Trial $khudhaTrial/$Runs ($Phase): preparing an isolated session..."
    $khudhaWatch = $null
    $khudhaSource = ""
    $khudhaElapsed = $null
    try {
        $khudhaSessionBody = @{ stage = 'graduate'; majorSlug = 'computer-science' } | ConvertTo-Json -Compress
        $khudhaSnapshot = Invoke-RestMethod -Method Post -Uri "$khudhaUrl/api/session" `
            -ContentType 'application/json; charset=utf-8' -Body $khudhaSessionBody `
            -SessionVariable khudhaTimingSession -TimeoutSec 120 -ErrorAction Stop
        if ($khudhaSnapshot.session.field.slug -ne 'cs-foundations' -or
            $khudhaSnapshot.learningPlan.experienceSlug -ne 'cs-foundations' -or
            $null -ne $khudhaSnapshot.currentTask) {
            throw "The test session did not open the expected introductory lesson."
        }
        $khudhaExpectedTitle = $khudhaSnapshot.learningPlan.tasks[0].title
        $khudhaTaskBody = @{ lessonSlug = 'cs-foundations' } | ConvertTo-Json -Compress
        Write-Host "Trial $khudhaTrial/$Runs: timing the task request..."
        $khudhaWatch = [Diagnostics.Stopwatch]::StartNew()
        $khudhaSnapshot = Invoke-RestMethod -Method Post -Uri "$khudhaUrl/api/tasks" `
            -ContentType 'application/json; charset=utf-8' -Body $khudhaTaskBody `
            -WebSession $khudhaTimingSession -TimeoutSec 120 -ErrorAction Stop
        $khudhaWatch.Stop()
        $khudhaElapsed = [Math]::Round($khudhaWatch.Elapsed.TotalMilliseconds, 1)
        $khudhaSource = [string]$khudhaSnapshot.currentTask.content.source
        if ($khudhaSnapshot.routingIssue -or $khudhaSnapshot.currentTask.number -ne 1 -or
            $khudhaSnapshot.currentTask.content.title -ne $khudhaExpectedTitle -or
            @($khudhaSnapshot.currentTask.content.criteria).Count -eq 0 -or
            $khudhaSnapshot.progress.completed -ne 0 -or
            $khudhaSnapshot.progress.generated -ne 1) {
            throw "The first task or its progress did not match the lesson."
        }
        if ($Phase -eq 'After' -and $khudhaSource -ne 'prepared') {
            throw "The server still returns the old task source. Publish the updated server before measuring After."
        }
        $khudhaRows += [pscustomobject]@{
            Timestamp = [DateTimeOffset]::Now.ToString('o'); Phase = $Phase; Site = $khudhaUrl
            Trial = $khudhaTrial; Experience = 'cs-foundations'; TaskMs = $khudhaElapsed
            Source = $khudhaSource; Passed = $true; Error = ''
        }
        Write-Host "Trial $khudhaTrial/$Runs: $khudhaElapsed ms, source=$khudhaSource"
    }
    catch {
        if ($null -ne $khudhaWatch -and $khudhaWatch.IsRunning) { $khudhaWatch.Stop() }
        if ($null -ne $khudhaWatch) { $khudhaElapsed = [Math]::Round($khudhaWatch.Elapsed.TotalMilliseconds, 1) }
        $khudhaRows += [pscustomobject]@{
            Timestamp = [DateTimeOffset]::Now.ToString('o'); Phase = $Phase; Site = $khudhaUrl
            Trial = $khudhaTrial; Experience = 'cs-foundations'; TaskMs = $khudhaElapsed
            Source = $khudhaSource; Passed = $false; Error = $_.Exception.Message
        }
        Write-Host "Trial $khudhaTrial/$Runs FAILED: $($_.Exception.Message)"
    }
}

$khudhaRows | Export-Csv -LiteralPath $OutputPath -NoTypeInformation -Encoding UTF8
$khudhaRows | Format-Table Trial, Phase, TaskMs, Source, Passed, Error -AutoSize -Wrap
$khudhaSuccess = @($khudhaRows | Where-Object { $_.Passed })
if ($khudhaSuccess.Count -gt 0) {
    $khudhaAverage = [Math]::Round(($khudhaSuccess | Measure-Object TaskMs -Average).Average, 1)
    $khudhaOrdered = @($khudhaSuccess.TaskMs | Sort-Object)
    $khudhaMiddle = [int][Math]::Floor($khudhaOrdered.Count / 2)
    $khudhaMedian = if ($khudhaOrdered.Count % 2) { $khudhaOrdered[$khudhaMiddle] } else {
        ($khudhaOrdered[$khudhaMiddle - 1] + $khudhaOrdered[$khudhaMiddle]) / 2
    }
    Write-Host "Successful requests: $($khudhaSuccess.Count)/$Runs. Mean: $khudhaAverage ms. Median: $([Math]::Round($khudhaMedian, 1)) ms."
}
Write-Host "CSV saved to: $OutputPath"
Write-Host "Compare Before and After on the SAME site. The timer measures task creation, not AI answer accuracy."
if ($khudhaSuccess.Count -ne $Runs) { throw "Some trials failed; inspect their rows before comparing averages." }
