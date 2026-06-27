$url = "https://github.com/shantokumer296/Pahari_Restora/archive/refs/heads/main.zip"
try {
    Write-Host "Trying to download from main branch..."
    Invoke-WebRequest -Uri $url -OutFile "repo.zip"
} catch {
    Write-Host "Failed to download main branch. Trying master branch..."
    $url = "https://github.com/shantokumer296/Pahari_Restora/archive/refs/heads/master.zip"
    Invoke-WebRequest -Uri $url -OutFile "repo.zip"
}

Write-Host "Extracting ZIP..."
Expand-Archive -Path "repo.zip" -DestinationPath "temp_extract"

Write-Host "Moving files to root..."
$extractedFolder = Get-ChildItem "temp_extract" | Select-Object -First 1
Get-ChildItem "$($extractedFolder.FullName)\*" | ForEach-Object {
    Move-Item $_.FullName "." -Force
}

Write-Host "Cleaning up..."
Remove-Item "temp_extract" -Recurse -Force
Remove-Item "repo.zip" -Force
Write-Host "Done!"
