import { Layout } from "@/components/layout";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Layout>
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <h1 className="text-9xl font-display font-extrabold text-white/5 select-none drop-shadow-sm">
          404
        </h1>
        <h2 className="mt-8 text-3xl font-display font-semibold text-white">Page not found</h2>
        <p className="mt-4 text-lg text-slate-400 max-w-md mx-auto">
          The page you are looking for doesn't exist or has been moved to another location.
        </p>
        <Link href="/" className="mt-10 inline-block">
          <Button size="lg" className="rounded-xl px-8 h-14 text-base bg-primary hover:bg-primary/90 text-primary-foreground">
            Return Home
          </Button>
        </Link>
      </div>
    </Layout>
  );
}
