/**
 * English translations — the source of truth for the translation key shape.
 * `vi.ts` is typed against this module so the two dictionaries cannot drift.
 */
export const en = {
  common: {
    loading: "Loading…",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    clear: "Clear",
    done: "Done",
    filters: "Filters",
  },
  combobox: {
    noResults: "No results found.",
    removeChip: "Remove {{value}}",
  },
  datePicker: {
    time: "Time",
    typedLabel: "Date and time",
    typedHint: "Format: {format}",
    typedError: "Enter a valid date and time.",
  },
  shell: {
    title: "Dashboard",
    signOut: "Sign out",
    toggleSidebar: "Toggle sidebar",
    nav: {
      tasks: "Tasks",
      users: "Users",
      roles: "Roles",
      settings: "Settings",
      profile: "Profile",
    },
    section: {
      manage: "Manage",
      preferences: "Preferences",
    },
  },
  login: {
    title: "Sign in",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    noAccount: "No account?",
    register: "Register",
    forgotPassword: "Forgot password?",
    passwordResetSuccess:
      "Your password has been reset. Sign in with your new password.",
    failed: "Sign in failed.",
  },
  google: {
    continue: "Continue with Google",
    continueDemo: "Continue with Google (demo)",
    failed: "Google sign-in failed. Please try again.",
    loadFailed:
      "Google sign-in could not load. You can still sign in with your password.",
    emailTaken:
      "This email already has an account. Sign in with your password instead.",
    or: "or",
  },
  forgotPassword: {
    title: "Forgot password?",
    description:
      "Enter your email address and we'll send you a link to reset your password.",
    email: "Email",
    submit: "Send reset link",
    backToSignIn: "Back to sign in",
    failed: "Could not send the reset link. Please try again.",
    confirmation: {
      title: "Check your inbox",
      body: "If an account exists for that email address, you'll receive a password reset link shortly.",
    },
    mockResetLink: "Open the reset link (demo)",
  },
  resetPassword: {
    title: "Reset password",
    description: "Choose a new password for your account.",
    newPassword: "New password",
    submit: "Reset password",
    invalidToken:
      "This reset link is invalid or has expired. Request a new link to continue.",
    requestNew: "Request a new reset link",
  },
  register: {
    title: "Register",
    name: "Name",
    email: "Email",
    password: "Password",
    submit: "Register",
    haveAccount: "Already have an account?",
    signIn: "Sign in",
    failed: "Registration failed.",
  },
  dateRange: {
    mode: "Filter mode",
    modes: {
      between: "Between",
      from: "From",
      until: "Until",
    },
    presets: {
      today: "Today",
      last7Days: "Last 7 days",
      thisMonth: "This month",
    },
  },
  table: {
    pagination: {
      label: "Pagination",
      rowsPerPage: "Rows per page",
      prev: "Previous page",
      next: "Next page",
      pageLabel: "Page {page}",
    },
  },
  profile: {
    editProfile: "Edit profile",
    title: "Edit profile",
    details: "Profile",
    name: "Name",
    email: "Email",
    roles: "Roles",
    loading: "Loading profile…",
    error: "Could not load your profile.",
    retry: "Try again",
    save: "Save changes",
    saveSuccess: "Profile updated",
    saveFailed: "Failed to update profile",
    nameMax: "Name must be at most 100 characters.",
    googleOnly: {
      title: "You sign in with Google",
      body: "This account has no password. Use Forgot password to set one; after that you can sign in with Google or with your password.",
    },
    password: {
      title: "Change password",
      current: "Current password",
      new: "New password",
      submit: "Update password",
      success: "Password updated",
      failed: "Failed to update password",
    },
  },
  settings: {
    title: "Settings",
    theme: {
      title: "Theme",
      light: "Light",
      dark: "Dark",
      system: "System",
    },
    locale: {
      title: "Language",
      en: "English",
      vi: "Tiếng Việt",
    },
    currency: {
      title: "Currency",
      sampleLabel: "Sample amount",
    },
  },
  error: {
    title: "Something went wrong",
    body: "An unexpected error occurred. Please try again.",
    retry: "Try again",
  },
  validation: {
    required: "This field is required.",
    email: "Enter a valid email address.",
    passwordMin: "Password must be at least {{min}} characters.",
  },
}

export type Translation = typeof en
