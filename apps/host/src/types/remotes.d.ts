/**
 * Hand-written ambient declarations for federation-exposed Remote modules.
 * `dts: false` is set on both sides, so this file is the type contract the Host
 * controls. Ticket #4 will move these declarations into
 * `@workspace/remote-contract`.
 */
declare module "tasks/HarnessPage" {
  import type { ComponentType } from "react"

  export type LiveStatus = "offline" | "connecting" | "live" | "reconnecting"
  export type HarnessPageProps = { liveStatus: LiveStatus }

  const HarnessPage: ComponentType<HarnessPageProps>
  export default HarnessPage
}
