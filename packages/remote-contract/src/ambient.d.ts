/**
 * Ambient declarations for the modules each Remote exposes.
 *
 * `dts: false` is set on every federation config, so these hand-written
 * declarations are the type contract the Host (and any Remote consuming
 * another Remote) compiles against. Keep this file a global script — no
 * top-level imports/exports — so `declare module` creates modules rather than
 * augmenting existing ones. Inline `import()` types are module-safe.
 *
 * Consumers include it with `import "@workspace/remote-contract/ambient"`.
 */

declare module "tasks/TasksPage" {
  const TasksPage: import("react").ComponentType<
    import("@workspace/remote-contract").TasksPageProps
  >
  export default TasksPage
}

declare module "tasks/DashboardPage" {
  const DashboardPage: import("react").ComponentType<
    import("@workspace/remote-contract").DashboardPageProps
  >
  export default DashboardPage
}

declare module "admin/UsersPage" {
  const UsersPage: import("react").ComponentType<
    import("@workspace/remote-contract").UsersPageProps
  >
  export default UsersPage
}

declare module "admin/RolesPage" {
  const RolesPage: import("react").ComponentType<
    import("@workspace/remote-contract").RolesPageProps
  >
  export default RolesPage
}
