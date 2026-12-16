type Env = Readonly<Record<string, string | undefined>>;
export declare const USAGE_ENV = "FLOWSTATE_USAGE";
export type SurfacedVia = "search" | "match";
export interface UsageRecord {
    readonly date: string;
    readonly backlog: string;
    readonly id: string;
    readonly via: SurfacedVia;
}
export declare function isUsageEnabled(env?: Env): boolean;
export declare function usagePath(env?: Env): string;
export declare function recordSurfaced(entries: readonly {
    readonly backlog: string;
    readonly id: string;
}[], via: SurfacedVia, env?: Env): Promise<void>;
export declare function readUsage(env?: Env): Promise<UsageRecord[]>;
export {};
