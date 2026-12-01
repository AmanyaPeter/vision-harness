$ErrorActionPreference = 'Stop'

# The fixed helper takes a literal path through the environment. It checks the
# current token's SID and all explicit and inherited allow entries before use.
$path = $env:VISION_STATE_CHECK_PATH
$item = Get-Item -LiteralPath $path -Force
if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { exit 1 }
if ($item.PSIsContainer -ne ($env:VISION_STATE_CHECK_KIND -eq 'directory')) { exit 1 }

$acl = Get-Acl -LiteralPath $path
$sections = [System.Security.AccessControl.AccessControlSections]::Access
$descriptor = [System.Security.AccessControl.RawSecurityDescriptor]::new($acl.GetSecurityDescriptorSddlForm($sections))
if ($null -eq $descriptor.DiscretionaryAcl) { exit 1 }
$sidType = [System.Security.Principal.SecurityIdentifier]
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if ($acl.GetOwner($sidType).Value -ne $user) { exit 1 }
$trusted = @($user, 'S-1-5-18', 'S-1-5-32-544')
foreach ($rule in $acl.GetAccessRules($true, $true, $sidType)) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted) { exit 1 }
}
exit 0
