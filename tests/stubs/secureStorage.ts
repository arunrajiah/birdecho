export async function getToken(): Promise<string | null> {
  return null;
}

// In-memory Bases and deployments for adapter tests (set through __setBases / __setDeployments).
let bases: { hardwareId: string; apiKey?: string; deviceId?: string; deploymentId?: string }[] = [];
let deployments: Record<string, string> = {};
export function __setBases(b: typeof bases) { bases = b; }
export function __setDeployments(d: Record<string, string>) { deployments = d; }
export async function getBases() { return bases; }
export async function getBaseDeployments() { return deployments; }
