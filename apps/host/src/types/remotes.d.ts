/**
 * Typed access to federation-exposed Remote modules.
 *
 * `dts: false` is set on both sides, so the ambient declarations shipped by
 * `@workspace/remote-contract/ambient` are the type contract the Host
 * compiles against. This file only pulls them into the Host program.
 */
import "@workspace/remote-contract/ambient"
