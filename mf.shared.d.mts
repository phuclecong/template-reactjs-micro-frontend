export interface SharedDependency {
  singleton: boolean
  requiredVersion: string
  strictVersion: boolean
}

export declare const shared: Record<string, SharedDependency>
