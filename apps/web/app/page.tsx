import { readPublicConfig } from "@infiniprep/config/public";
import type { ServiceStatus } from "@infiniprep/types";
import { Button } from "@infiniprep/ui/button";

const expectedApiStatus: ServiceStatus = { service: "infiniprep-api", status: "ok" };

export default function HomePage() {
  const { apiBaseUrl } = readPublicConfig();

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-4 px-4">
      <h1 className="text-3xl font-semibold">Infinity SI Academy</h1>
      <p>The web app is running. The home page and catalog arrive in T10.</p>
      <p className="text-sm">
        API {expectedApiStatus.service} at {apiBaseUrl}
      </p>
      <Button className="self-start border">Shared UI button</Button>
    </main>
  );
}
