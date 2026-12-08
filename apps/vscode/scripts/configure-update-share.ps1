<#
.SYNOPSIS
Allow one approved Windows update-share host for VS Code.

.PARAMETER ShareHost
Host name or IP address from the configured UNC feed. Supply only the host.

.PARAMETER Scope
Process affects the current PowerShell process and its children. User applies
to the account running the script. Machine applies to the computer and needs
administrator permissions. Start VS Code from an environment that has loaded
the saved value.
#>
[CmdletBinding(SupportsShouldProcess)]
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('\A[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\z')]
  [string]$ShareHost,

  [Parameter(Mandatory = $true)]
  [ValidateSet('Process', 'User', 'Machine')]
  [string]$Scope
)

$ErrorActionPreference = 'Stop'
$variable = 'NODE_UNC_HOST_ALLOWLIST'
$target = [System.EnvironmentVariableTarget]$Scope
$current = [Environment]::GetEnvironmentVariable($variable, $target)
$hosts = $current -split '\\' | Where-Object { $_ -ne '' }

if ($hosts -contains $ShareHost) { return }

$value = (@($hosts) + $ShareHost) -join '\'
if ($PSCmdlet.ShouldProcess("$Scope environment", "Add $ShareHost to $variable")) {
  [Environment]::SetEnvironmentVariable($variable, $value, $target)
}
