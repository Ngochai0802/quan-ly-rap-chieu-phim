export const RoleHierarchy: Record<string, string[]> = {
  SuperAdmin: ['SuperAdmin', 'Manager', 'Staff', 'Customer'],
  Manager: ['Manager', 'Staff', 'Customer'],
  Staff: ['Staff', 'Customer'],
  Customer: ['Customer'],
};
