/** Passo a passo oficial do Playnite (script do próprio Playnite; doc 08, ADR-062). */
export const PLAYNITE_SCRIPT = `$games = $PlayniteApi.Database.Games | ForEach-Object {
  [pscustomobject]@{
    id = $_.Id.ToString()
    name = $_.Name
    source = if ($_.Source) { $_.Source.Name } else { $null }
    plugin = $_.PluginId.ToString()
    gameId = $_.GameId
    platforms = @($_.Platforms | ForEach-Object { $_.Name })
    playtime = [int64]$_.Playtime
    lastActivity = if ($_.LastActivity) { $_.LastActivity.ToUniversalTime().ToString("o") } else { $null }
    completion = if ($_.CompletionStatus) { $_.CompletionStatus.Name } else { $null }
    favorite = [bool]$_.Favorite
    year = if ($_.ReleaseDate) { $_.ReleaseDate.Value.Year } else { $null }
  }
}
ConvertTo-Json -InputObject @($games) -Depth 4 | Set-Content "$env:USERPROFILE\\Desktop\\playnite-biblioteca.json" -Encoding UTF8`;
