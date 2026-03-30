import { useState } from "react";
import { useLocation, Link } from "wouter";
import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { Globe, ChevronRight, Loader2, LayoutDashboard } from "lucide-react";
import { useListAnalyses, useCreateAnalysis } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";

const StatusBadge = ({ status }: { status: string }) => {
  const colors: Record<string, string> = {
    completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse",
    failed: "bg-rose-500/10 text-rose-400 border-rose-500/20"
  };
  
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${colors[status] || colors.pending}`}>
      {status}
    </span>
  );
};

export default function Home() {
  const [url, setUrl] = useState("");
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data, isLoading: isLoadingList } = useListAnalyses({ limit: 50 });

  const { mutate, isPending } = useCreateAnalysis({
    mutation: {
      onSuccess: (result) => {
        toast({ title: "Analysis Started", description: "Navigating to report..." });
        setLocation(`/analysis/${result.id}`);
      },
      onError: (error: Error) => {
        toast({ 
          title: "Analysis Failed", 
          description: error?.message || "Failed to analyze URL.", 
          variant: "destructive" 
        });
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;
    
    let finalUrl = url;
    if (!/^https?:\/\//i.test(finalUrl)) {
      finalUrl = 'https://' + finalUrl;
    }
    
    mutate({ data: { url: finalUrl } });
  };

  return (
    <Layout>
      {/* Hero Section */}
      <div className="absolute top-0 left-0 w-full h-[600px] z-0 pointer-events-none overflow-hidden">
        <img
          src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
          alt="Hero abstract"
          className="w-full h-full object-cover opacity-20 [mask-image:linear-gradient(to_bottom,white,transparent)]"
        />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative z-10 w-full max-w-3xl mx-auto mt-20 text-center"
      >
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-extrabold text-white tracking-tight drop-shadow-sm">
          Scraptor
        </h1>
        <p className="mt-6 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Hunt any URL. Extract SEO metadata, readability scores, keywords, and deep page insights — powered by Firecrawl.
        </p>

        <form onSubmit={handleSubmit} className="relative w-full mt-12 group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary/30 to-blue-600/30 rounded-[2rem] blur opacity-25 group-hover:opacity-50 transition duration-500"></div>
          <div className="relative flex items-center bg-card/60 backdrop-blur-xl border border-white/10 rounded-[1.5rem] p-2 shadow-2xl transition-all hover:border-white/20">
            <Globe className="absolute left-6 text-slate-400" size={22} />
            <input
              type="text"
              required
              placeholder="Enter any URL (e.g. https://example.com)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full pl-14 pr-36 py-4 bg-transparent text-white placeholder:text-slate-500 focus:outline-none text-lg"
            />
            <Button
              type="submit"
              disabled={isPending}
              className="absolute right-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-8 py-6 transition-all hover:shadow-lg hover:shadow-primary/25 hover:-translate-y-0.5 active:translate-y-0"
            >
              {isPending ? <Loader2 className="animate-spin" size={20} /> : "Analyze"}
            </Button>
          </div>
        </form>
      </motion.div>

      {/* History List */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="mt-32 w-full max-w-4xl mx-auto z-10 relative"
      >
        <h2 className="text-xl font-display font-semibold text-white mb-6 flex items-center gap-3">
          <LayoutDashboard className="text-primary" size={22} />
          Recent Analyses
        </h2>

        {isLoadingList ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 w-full bg-white/5 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : data?.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.01] p-12 text-center">
            <p className="text-slate-400">No past analyses found. Submit your first URL above!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {data?.items.map((item) => (
              <Link key={item.id} href={`/analysis/${item.id}`} className="group block">
                <div className="rounded-2xl border border-white/5 bg-card/40 p-5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-card hover:shadow-xl hover:shadow-black/20 hover:border-white/15">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 overflow-hidden">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/5 text-slate-400 group-hover:text-primary group-hover:bg-primary/10 transition-colors">
                        <Globe size={20} />
                      </div>
                      <div className="flex flex-col overflow-hidden">
                        <h4 className="truncate text-base font-semibold text-white">
                          {item.title || "Untitled Document"}
                        </h4>
                        <span className="truncate text-sm text-slate-400 group-hover:text-slate-300 transition-colors">
                          {item.url}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 pl-16 sm:pl-0">
                      <StatusBadge status={item.status} />
                      <span className="text-xs text-slate-500 min-w-[100px] text-right hidden sm:block">
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </span>
                      <ChevronRight size={20} className="text-slate-600 group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </motion.div>
    </Layout>
  );
}
