<#
.SYNOPSIS
  Creates the Projects and ProjectFollows lists the web part reads, and seeds 30 example projects.

.DESCRIPTION
  Needs PnP PowerShell 2.x or later (Install-Module PnP.PowerShell) and PowerShell 7.4+.
  Since September 2024 PnP PowerShell needs your own Entra ID app registration; pass its client id.
  See https://pnp.github.io/powershell/articles/registerapplication.html

  Projects owned by "Daniel Okafor" in the example data are given to -MyEmail, so you see the
  status editor on those four. Every other project goes to -OthersEmail (a second user in the
  tenant). If you leave -OthersEmail out, those projects are left unassigned and read-only to you.

.EXAMPLE
  ./Provision-PortfolioLists.ps1 -SiteUrl https://contoso.sharepoint.com/sites/dto `
    -ClientId 00000000-0000-0000-0000-000000000000 -MyEmail you@contoso.onmicrosoft.com `
    -OthersEmail colleague@contoso.onmicrosoft.com
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)] [string] $SiteUrl,
  [Parameter(Mandatory)] [string] $ClientId,
  [Parameter(Mandatory)] [string] $MyEmail,
  [string] $OthersEmail,
  [string] $ListTitle = 'Projects',
  [string] $FollowsListTitle = 'ProjectFollows'
)

$ErrorActionPreference = 'Stop'
Connect-PnPOnline -Url $SiteUrl -ClientId $ClientId -Interactive

# ---------- Projects ----------
if (-not (Get-PnPList -Identity $ListTitle -ErrorAction SilentlyContinue)) {
  Write-Host "Creating list $ListTitle"
  New-PnPList -Title $ListTitle -Template GenericList -OnQuickLaunch | Out-Null

  Add-PnPField -List $ListTitle -DisplayName 'Project code' -InternalName 'ProjectCode' -Type Text -AddToDefaultView | Out-Null
  Set-PnPField -List $ListTitle -Identity 'ProjectCode' -Values @{ Indexed = $true }
  Add-PnPField -List $ListTitle -DisplayName 'Summary' -InternalName 'Summary' -Type Note | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Status' -InternalName 'Status' -Type Choice -Choices 'On track', 'At risk', 'Off track', 'Complete' -AddToDefaultView | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Phase' -InternalName 'Phase' -Type Choice -Choices 'Discovery', 'Build', 'Pilot', 'Live' -AddToDefaultView | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Department' -InternalName 'Department' -Type Choice `
    -Choices 'Digital', 'Finance', 'Legal', 'Facilities', 'Customer Service', 'People', 'Operations' -AddToDefaultView | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Owner' -InternalName 'Owner' -Type User -AddToDefaultView | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Start date' -InternalName 'StartDate' -Type DateTime | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Due date' -InternalName 'DueDate' -Type DateTime -AddToDefaultView | Out-Null
  Add-PnPField -List $ListTitle -DisplayName 'Percent complete' -InternalName 'PercentComplete' -Type Number -AddToDefaultView | Out-Null

  # Date only, and DueDate indexed for the server-side sort.
  foreach ($f in 'StartDate', 'DueDate') {
    Set-PnPField -List $ListTitle -Identity $f -Values @{ DisplayFormat = 0 }
  }
  Set-PnPField -List $ListTitle -Identity 'DueDate' -Values @{ Indexed = $true }
  Set-PnPField -List $ListTitle -Identity 'PercentComplete' -Values @{ MinimumValue = 0; MaximumValue = 100 }
}

# ---------- ProjectFollows ----------
if (-not (Get-PnPList -Identity $FollowsListTitle -ErrorAction SilentlyContinue)) {
  Write-Host "Creating list $FollowsListTitle"
  New-PnPList -Title $FollowsListTitle -Template GenericList | Out-Null
  $projects = Get-PnPList -Identity $ListTitle
  Add-PnPFieldFromXml -List $FollowsListTitle -FieldXml (
    "<Field Type='Lookup' DisplayName='Project' Name='Project' StaticName='Project' List='{$($projects.Id)}' ShowField='Title' Indexed='TRUE' />"
  ) | Out-Null
  Set-PnPField -List $FollowsListTitle -Identity 'Author' -Values @{ Indexed = $true }
}

# ---------- Seed ----------
$existing = (Get-PnPListItem -List $ListTitle -PageSize 500).Count
if ($existing -gt 0) {
  Write-Host "$ListTitle already has $existing items. Skipping the seed."
  return
}

$rows = Get-Content -Raw -Path (Join-Path $PSScriptRoot 'projects.json') | ConvertFrom-Json
foreach ($r in $rows) {
  $values = @{
    Title           = $r.Title
    ProjectCode     = $r.ProjectCode
    Summary         = $r.Summary
    Status          = $r.Status
    Phase           = $r.Phase
    Department      = $r.Department
    StartDate       = $r.StartDate
    DueDate         = $r.DueDate
    PercentComplete = $r.PercentComplete
  }
  if ($r.OwnerKey -eq 'do') { $values.Owner = $MyEmail }
  elseif ($OthersEmail) { $values.Owner = $OthersEmail }
  Add-PnPListItem -List $ListTitle -Values $values | Out-Null
  Write-Host "  + $($r.ProjectCode) $($r.Title)"
}
Write-Host "Done. Set the web part's data source to 'SharePoint list on this site'."
