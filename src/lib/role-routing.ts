export type RouteRole = 'customer' | 'merchant' | 'dasher' | 'admin';
export type RouteApplicationStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended' | null;
export type RouteAccountStatus = 'active' | 'suspended' | 'restricted';

export type RoleRoutingUser = {
  role: RouteRole;
  accountStatus: RouteAccountStatus;
  applicationStatus: RouteApplicationStatus;
};

export type RoleDestination =
  | '/(customer)'
  | '/(merchant)/dashboard'
  | '/(dasher)/dashboard'
  | '/(admin)/overview'
  | '/(auth)/account-suspended'
  | '/(auth)/application-status';

export function resolveTrustedRole(
  profileRole: RouteRole | null | undefined
): RouteRole | null {
  return profileRole || null;
}

export function roleDestination(user: RoleRoutingUser): RoleDestination {
  if (user.accountStatus !== 'active') return '/(auth)/account-suspended';
  if (user.role === 'customer') return '/(customer)';
  if (user.role === 'admin') return '/(admin)/overview';
  if (user.applicationStatus === 'approved') {
    return user.role === 'merchant' ? '/(merchant)/dashboard' : '/(dasher)/dashboard';
  }
  return '/(auth)/application-status';
}
