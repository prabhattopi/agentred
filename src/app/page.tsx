import { ArenaWorkspace } from "@/components/ArenaWorkspace";
import { getAvailableProviders } from "@/lib/env";

export default function HomePage() {
  const providers = getAvailableProviders();
  return <ArenaWorkspace initialProviders={providers} />;
}
