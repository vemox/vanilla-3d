export interface PaddleSettings {
  environment?: "sandbox" | "production";
  token?: string;
  prices?: Partial<Record<"individual" | "team", string>>;
  portal?: string;
}
type Env = Record<string, string | undefined>;
export const ONLINE: ("individual" | "team")[];
export function resolve(env: Env): { config: PaddleSettings; notes: string[] };
export function describe(result: { config: PaddleSettings; notes: string[] }): string;
export function paddleTag(html: string, env: Env, log?: (line: string) => void): string;
export function paddleEnv(file?: string): Env;
