import React from "react";
import { useRoute, useLocation } from "wouter";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  Globe, 
  ExternalLink, 
  AlertCircle, 
  Type, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  Heading1, 
  BookOpen,
  CheckCircle2,
  XCircle,
  Activity,
  FileCode,
  ChevronDown,
  Trash2,
  Loader2,
  ChevronLeft
} from "lucide-react";
import { 
  useGetAnalysis, 
  useDeleteAnalysis,
  getListAnalysesQueryKey
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const StatusBadge = ({ status }: { status: string }) => {
  const colors: Record<string, string> = {
    completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse",
    failed: "bg-rose-500/10 text-rose-400 border-rose-500/20"
  };
  return (
    <span className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${colors[status] || colors.pending}`}>
      {status}
    </span>
  );
};

const MetricCard = ({ title, value, icon: Icon }: { title: string, value: string | number, icon: React.ComponentType<{ size?: number }> }) => (
  <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-5 transition-colors hover:bg-white/[0.04]">
    <div className="flex items-center gap-3">
      <div className="p-2.5 rounded-xl bg-white/5 text-blue-400">
        <Icon size={18} />
      </div>
      <p className="text-sm font-medium text-slate-400">{title}</p>
    </div>
    <p className="mt-4 text-3xl font-display font-bold tracking-tight text-white">{value}</p>
  </div>
);

const TagMetric = ({ title, active }: { title: string, active: boolean }) => (
  <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-colors hover:bg-white/[0.04]">
    <span className="text-sm font-medium text-slate-300">{title}</span>
    {active ? (
      <CheckCircle2 size={20} className="text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.4)]" />
    ) : (
      <XCircle size={20} className="text-slate-600" />
    )}
  </div>
);

function DetailSkeleton() {
  return (
    <Layout>
      <div className="space-y-8 animate-pulse mt-8 max-w-5xl mx-auto">
        <div className="flex gap-4">
          <div className="h-14 w-14 bg-white/5 rounded-xl" />
          <div className="flex flex-col gap-2 flex-1">
            <div className="h-8 w-1/3 bg-white/5 rounded-lg" />
            <div className="h-4 w-1/4 bg-white/5 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-32 bg-white/5 rounded-2xl" />)}
        </div>
        <div className="h-48 w-full bg-white/5 rounded-2xl" />
      </div>
    </Layout>
  );
}

export default function AnalysisDetail() {
  const [, params] = useRoute("/analysis/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const id = parseInt(params?.id || "0", 10);
  
  const { data: analysis, isLoading } = useGetAnalysis(id, {
    query: { enabled: id > 0 }
  });

  const deleteMutation = useDeleteAnalysis({
    mutation: {
      onSuccess: () => {
        toast({ title: "Analysis deleted successfully" });
        queryClient.invalidateQueries({ queryKey: ["/api/analyses"] });
        setLocation("/");
      },
      onError: (err) => {
        toast({ title: "Failed to delete", description: err.message, variant: "destructive" });
      }
    }
  });

  if (isLoading) return <DetailSkeleton />;
  
  if (!analysis) return (
    <Layout>
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <AlertCircle size={48} className="text-rose-500 mb-4" />
        <h2 className="text-2xl font-semibold text-white">Analysis not found</h2>
        <p className="mt-2 text-slate-400">The requested analysis could not be located.</p>
        <Link href="/" className="mt-8">
          <Button variant="outline">Go back home</Button>
        </Link>
      </div>
    </Layout>
  );

  return (
    <Layout>
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-5xl mx-auto pb-16"
      >
        <Link href="/" className="inline-flex items-center text-sm font-medium text-slate-400 hover:text-white transition-colors mb-8">
          <ChevronLeft size={16} className="mr-1" /> Back to Dashboard
        </Link>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            {analysis.favicon ? (
              <img
                src={analysis.favicon}
                alt="Favicon"
                className="w-14 h-14 rounded-xl bg-white/5 p-2 border border-white/10 shadow-lg shadow-black/20"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shadow-lg shadow-black/20">
                <Globe className="text-slate-400" size={28} />
              </div>
            )}
            <div className="pt-1">
              <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight leading-tight">
                {analysis.title || "Untitled Page"}
              </h1>
              <a href={analysis.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:text-primary/80 transition-colors inline-flex items-center gap-1.5 mt-2 text-base font-medium">
                {analysis.url} <ExternalLink size={16} />
              </a>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <StatusBadge status={analysis.status} />
            
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="icon" className="bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 hover:text-rose-400 border border-rose-500/20 shadow-none">
                  <Trash2 size={18} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="bg-card border-white/10 text-white">
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this analysis?</AlertDialogTitle>
                  <AlertDialogDescription className="text-slate-400">
                    This action cannot be undone. This will permanently remove the data for {analysis.url}.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="bg-transparent border-white/10 hover:bg-white/5 text-white">Cancel</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={(e) => { e.preventDefault(); deleteMutation.mutate({ id: analysis.id }); }} 
                    className="bg-rose-600 text-white hover:bg-rose-700"
                  >
                    {deleteMutation.isPending ? <Loader2 className="animate-spin" /> : "Delete"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Error State */}
        {analysis.status === 'failed' && (
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="mt-8 bg-rose-500/10 border border-rose-500/20 rounded-2xl p-6 flex gap-4 text-rose-400">
            <AlertCircle size={24} className="shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-rose-300 text-lg">Crawl Failed</h3>
              <p className="mt-1 leading-relaxed text-rose-400/80">{analysis.errorMessage || "An unknown error occurred while analyzing this URL. It might be unreachable, password protected, or blocking scrapers."}</p>
            </div>
          </motion.div>
        )}

        {/* Content State */}
        {analysis.status === 'completed' && (
          <div className="mt-12 space-y-12">
            
            {/* AI Summary */}
            {analysis.summary && (
              <div className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 to-transparent p-8 relative overflow-hidden shadow-2xl shadow-primary/5">
                <div className="absolute -top-10 -right-10 opacity-5">
                  <Activity size={200} />
                </div>
                <h3 className="text-xl font-display font-semibold text-primary mb-4 relative z-10 flex items-center gap-2">
                  <Activity size={20} /> AI Page Summary
                </h3>
                <p className="text-slate-300 text-lg leading-relaxed relative z-10 font-medium">
                  {analysis.summary}
                </p>
              </div>
            )}

            {/* SEO Metrics Grid */}
            {analysis.seoMetrics && (
              <div>
                <h3 className="text-xl font-display font-semibold text-white mb-6">Content Metrics</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <MetricCard title="Word Count" value={analysis.seoMetrics.wordCount} icon={Type} />
                  <MetricCard title="Images" value={analysis.seoMetrics.imageCount} icon={ImageIcon} />
                  <MetricCard title="Hyperlinks" value={analysis.seoMetrics.linkCount} icon={LinkIcon} />
                  <MetricCard title="H1 / H2 Tags" value={`${analysis.seoMetrics.h1Count} / ${analysis.seoMetrics.h2Count}`} icon={Heading1} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
                  {/* Readability Score */}
                  <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-6 lg:col-span-1">
                    <div className="flex items-center justify-between mb-5">
                      <h3 className="font-medium text-slate-300 flex items-center gap-2">
                        <BookOpen size={18} className="text-indigo-400" /> Readability Score
                      </h3>
                      <span className="text-3xl font-display font-bold text-white">
                        {analysis.seoMetrics.readabilityScore.toFixed(0)}<span className="text-slate-500 text-lg font-medium">/100</span>
                      </span>
                    </div>
                    <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                      <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-primary rounded-full transition-all duration-1000 relative"
                        style={{ width: `${Math.min(100, Math.max(0, analysis.seoMetrics.readabilityScore))}%` }}
                      >
                        <div className="absolute inset-0 bg-white/20 w-full h-full [mask-image:linear-gradient(45deg,transparent,rgba(0,0,0,0.5),transparent)] animate-[shimmer_2s_infinite]"></div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-400 mt-4">
                      Flesch reading ease score. Scores above 60 are easily understood by 13-15 year olds.
                    </p>
                  </div>

                  {/* Booleans */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <TagMetric title="Canonical URL" active={analysis.seoMetrics.hasCanonical} />
                    <TagMetric title="OpenGraph Tags" active={analysis.seoMetrics.hasOpenGraph} />
                    <TagMetric title="Twitter Cards" active={analysis.seoMetrics.hasTwitterCard} />
                  </div>
                </div>
              </div>
            )}

            {/* Keywords */}
            {analysis.keywords && analysis.keywords.length > 0 && (
              <div>
                <h3 className="text-xl font-display font-semibold text-white mb-6">Extracted Keywords</h3>
                <div className="flex flex-wrap gap-2.5">
                  {analysis.keywords.map(kw => (
                    <span key={kw} className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-medium text-slate-300 transition-colors shadow-sm cursor-default">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Raw Markdown */}
            {analysis.firecrawlRawMarkdown && (
              <div className="pt-6 border-t border-white/10">
                <Collapsible>
                  <CollapsibleTrigger asChild>
                    <Button variant="outline" className="w-full justify-between bg-white/[0.02] border-white/10 hover:bg-white/[0.05] h-14 px-6 rounded-2xl group text-white hover:text-white">
                      <span className="flex items-center gap-3 font-semibold text-base">
                        <FileCode size={20} className="text-slate-400 group-hover:text-primary transition-colors" /> View Raw Scraped Markdown
                      </span>
                      <ChevronDown size={20} className="text-slate-500 group-data-[state=open]:rotate-180 transition-transform" />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-4">
                    <div className="bg-[#0B1120] border border-white/10 rounded-2xl p-6 overflow-y-auto max-h-[600px] shadow-inner relative">
                      <div className="prose prose-invert prose-slate max-w-none text-sm prose-pre:bg-white/5 prose-pre:border prose-pre:border-white/10">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {analysis.firecrawlRawMarkdown}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            )}

          </div>
        )}
      </motion.div>
    </Layout>
  );
}
