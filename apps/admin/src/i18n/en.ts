/**
 * English translations owned by the admin Remote: the Users list. The Host
 * registers only its own slices; these are added to the shared i18next
 * instance by `src/i18n.ts`.
 */
export const en = {
  users: {
    title: "Users",
    searchLabel: "Search users",
    searchPlaceholder: "Search users…",
    loading: "Loading users…",
    empty: "No users yet.",
    emptyNoMatch: "No users match your search or filters.",
    error: "Could not load users.",
    retry: "Try again",
    total: "{{total}} users",
    filters: {
      label: "User filters",
      role: "Role",
    },
    columns: {
      name: "Name",
      email: "Email",
      roles: "Roles",
      actions: "Actions",
    },
    delete: "Delete",
    deleteTitle: "Delete user?",
    deleteBody: "Delete {{name}}? This cannot be undone.",
    rolesUpdated: "Roles updated",
    failedRolesUpdate: "Failed to update roles",
    lastAdministrator: "At least one Administrator must remain.",
    deleted: "User deleted",
    failedDelete: "Failed to delete user",
    rolesLabel: "Roles for {{name}}",
  },
}

export type AdminTranslation = typeof en
