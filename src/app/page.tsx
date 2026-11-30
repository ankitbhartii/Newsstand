import { ErrorBoundary } from "@/components/ErrorBoundary";
import { EpaperReader } from "@/components/EpaperReader";

/** Root ePaper reader entry point wrapped in an error boundary. */
export default function Home() {
  return (
    <ErrorBoundary>
      <EpaperReader />
    </ErrorBoundary>
  );
}
