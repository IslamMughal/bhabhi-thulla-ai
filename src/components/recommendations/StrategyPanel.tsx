"use client";

import { RecommendationRecord } from "@/types/game";
import { PlayingCard } from "@/components/cards/PlayingCard";
import { Sparkles, AlertTriangle, Info, CheckCircle2 } from "lucide-react";

interface StrategyPanelProps {
  recommendation: RecommendationRecord;
  onSelectSuggestedCard?: (cardId: RecommendationRecord["suggestedCardId"]) => void;
}

export function StrategyPanel({
  recommendation,
  onSelectSuggestedCard,
}: StrategyPanelProps) {
  const confidenceBadge =
    recommendation.confidence === "HIGH"
      ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
      : recommendation.confidence === "MEDIUM"
        ? "bg-amber-500/20 text-amber-200 border-amber-400/40"
        : "bg-slate-600/40 text-slate-200 border-slate-500/40";

  return (
    <section className="rounded-2xl border border-amber-400/35 bg-[#0b2e1f]/95 p-3.5 shadow-lg">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <h3 className="text-sm font-bold text-amber-200">
            Advisory Strategy Hint
          </h3>
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${confidenceBadge}`}
        >
          {recommendation.confidence} Confidence
        </span>
      </div>

      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <PlayingCard
            cardId={recommendation.suggestedCardId}
            highlighted
            size="md"
            badge="AI"
            onClick={
              onSelectSuggestedCard
                ? () => onSelectSuggestedCard(recommendation.suggestedCardId)
                : undefined
            }
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs leading-relaxed text-slate-100">
            {recommendation.rationale}
          </p>
          <p className="text-[11px] text-amber-200/80 italic">
            Advisory only — tap your chosen card when you physically play it.
          </p>
        </div>
      </div>

      {recommendation.alternatives.length > 0 && (
        <div className="mt-3 border-t border-emerald-800/60 pt-2.5">
          <div className="text-[11px] font-semibold text-emerald-200/80 mb-1.5">
            Alternatives:
          </div>
          <div className="flex flex-wrap gap-2">
            {recommendation.alternatives.map((alt) => (
              <div
                key={alt.cardId}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-800/70 bg-[#071f15]/80 px-2 py-1"
              >
                <PlayingCard
                  cardId={alt.cardId}
                  size="xs"
                  onClick={
                    onSelectSuggestedCard
                      ? () => onSelectSuggestedCard(alt.cardId)
                      : undefined
                  }
                />
                <span className="text-[11px] text-emerald-100/85">
                  Thulla {Math.round(alt.thullaTriggerRisk * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2.5 space-y-1 text-[11px] text-emerald-200/80">
        {recommendation.knownFacts.slice(0, 3).map((fact, idx) => (
          <div key={idx} className="flex items-start gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
            <span>{fact}</span>
          </div>
        ))}
        {recommendation.assumptions.slice(0, 2).map((asm, idx) => (
          <div key={idx} className="flex items-start gap-1.5 text-amber-200/80">
            <Info className="h-3.5 w-3.5 shrink-0 text-amber-300 mt-0.5" />
            <span>{asm}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
