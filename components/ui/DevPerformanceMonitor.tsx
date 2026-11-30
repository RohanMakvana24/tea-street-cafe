'use client';

import React, { useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronUp } from 'lucide-react';
import {
  performanceManager,
  type PerformanceTelemetry,
  type QualityTier,
} from '@/lib/three/performanceManager';
import {
  animationTelemetry,
  type CharacterAnimationTelemetry,
} from '@/lib/three/characterController';
import {
  conversationDirector,
  type TableDebugSummary,
} from '@/lib/three/conversationDirector';

interface DevPerformanceMonitorProps {
  isSoftwareGl: boolean;
}

/**
 * Strictly development-only WebGL, CPU & Character Animation diagnostics HUD.
 * - Completely excluded in production builds (`NODE_ENV !== 'development'` returns null)
 * - Collapsed by default so it never obstructs visual QA; toggle with click or Shift+P
 */
export function DevPerformanceMonitor({
  isSoftwareGl,
}: DevPerformanceMonitorProps) {
  const [expanded, setExpanded] = useState(false);
  const [showAnimDetails, setShowAnimDetails] = useState(false);
  const [stats, setStats] = useState<PerformanceTelemetry>(
    () => performanceManager.telemetry
  );
  const [animStats, setAnimStats] = useState<CharacterAnimationTelemetry>(
    () => ({ ...animationTelemetry })
  );
  const [tableSummaries, setTableSummaries] = useState<TableDebugSummary[]>([]);
  const [overrideTier, setOverrideTier] = useState<QualityTier | 'auto'>('auto');

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'P' || e.key === 'p')) {
        setExpanded((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development' || !expanded) return;
    return performanceManager.subscribeTelemetry((snapshot) => {
      setStats({ ...snapshot });
      setAnimStats({ ...animationTelemetry });
      if (showAnimDetails) {
        setTableSummaries(conversationDirector.getDebugSummaries().slice(0, 4));
      }
    });
  }, [expanded, showAnimDetails]);

  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  const handleSelectTier = (mode: QualityTier | 'auto') => {
    setOverrideTier(mode);
    performanceManager.setManualTier(mode === 'auto' ? null : mode, isSoftwareGl);
  };

  return (
    <div className="pointer-events-auto fixed bottom-3 left-3 z-50 select-none font-mono text-[11px] text-[#e5ded2]">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          title="Open Dev Performance & Animation Monitor (Shift+P)"
          className="flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0c0f15]/92 px-2.5 py-1 text-[10px] tracking-wider text-[#b7b0a4] shadow-lg transition-colors hover:border-[#e89c31]/50 hover:text-[#f8f5ef]"
        >
          <Activity className="h-3 w-3 text-[#e89c31]" aria-hidden="true" />
          <span>PERF</span>
          <ChevronUp className="h-3 w-3" aria-hidden="true" />
        </button>
      ) : (
        <div className="w-[276px] rounded-lg border border-white/15 bg-[#0a0d13]/96 p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="flex items-center gap-1.5 font-semibold tracking-wider text-[#f3b04a]">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              DEV PERF (Shift+P)
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Collapse dev performance monitor"
              className="rounded p-0.5 text-[#9a9389] hover:bg-white/10 hover:text-white"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <span className="text-[#8e887f]">FPS / Avg</span>
            <span
              className={`text-right font-semibold ${
                stats.avgFps >= 50
                  ? 'text-emerald-400'
                  : stats.avgFps >= 35
                    ? 'text-amber-400'
                    : 'text-rose-400'
              }`}
            >
              {stats.fps} / {stats.avgFps}
            </span>

            <span className="text-[#8e887f]">Frame / P95</span>
            <span className="text-right">
              {stats.frameTimeMs}ms / {stats.p95FrameTimeMs}ms
            </span>

            <span className="text-[#8e887f]">Slow Frames</span>
            <span className="text-right">{stats.slowFramePct}%</span>

            <span className="text-[#8e887f]">Draw Calls</span>
            <span className="text-right font-semibold text-[#f8f5ef]">
              {stats.drawCalls}
            </span>

            <span className="text-[#8e887f]">Triangles</span>
            <span className="text-right">
              {(stats.triangles / 1000).toFixed(1)}k
            </span>

            <span className="text-[#8e887f]">Geo / Tex</span>
            <span className="text-right">
              {stats.geometries} / {stats.textures}
            </span>

            <span className="text-[#8e887f]">Profile / DPR</span>
            <span className="text-right uppercase text-[#f3b04a]">
              {stats.qualityTier} · {stats.currentDpr.toFixed(2)}
            </span>

            <span className="text-[#8e887f]">Active Anims</span>
            <span className="text-right">{stats.activeAnimations}</span>

            <span className="text-[#8e887f]">Anim CPU / Δ°</span>
            <span className="text-right">
              {animStats.animCpuMs.toFixed(2)}ms ·{' '}
              {animStats.maxBoneDeltaDeg.toFixed(1)}°
            </span>

            <span className="text-[#8e887f]">LOD (N/M/D)</span>
            <span className="text-right">
              {animStats.nearCount}/{animStats.midCount}/{animStats.distantCount}
            </span>

            {stats.jsHeapMB !== null && (
              <>
                <span className="text-[#8e887f]">JS Heap</span>
                <span className="text-right">{stats.jsHeapMB} MB</span>
              </>
            )}
          </div>

          {/* Optional collapsible dev-only animation state & blend weight inspector */}
          <div className="mt-2 border-t border-white/10 pt-1.5">
            <button
              type="button"
              onClick={() => setShowAnimDetails((v) => !v)}
              className="flex w-full items-center justify-between text-[10px] uppercase tracking-wider text-[#b7b0a4] hover:text-[#f3b04a]"
            >
              <span>Animation Inspector</span>
              <span>{showAnimDetails ? '−' : '+'}</span>
            </button>
            {showAnimDetails && (
              <div className="mt-1.5 space-y-1 text-[10px] text-[#c7c0b4]">
                <div className="flex justify-between">
                  <span className="text-[#8e887f]">Hero State</span>
                  <span className="text-[#f3b04a]">
                    {animStats.heroFemaleState}
                    {animStats.heroCupAttached ? ' (cup)' : ''}
                  </span>
                </div>
                <div className="truncate text-[9px] text-[#9f988d]">
                  Weights: {animStats.heroFemaleWeights || '—'}
                </div>
                {tableSummaries.map((t) => (
                  <div
                    key={t.tableId}
                    className="flex justify-between text-[9px] text-[#9f988d]"
                  >
                    <span>{t.tableId.replace('table-', '')}</span>
                    <span>
                      {t.beatMode.replace('_', ' ')} ({t.speakerState})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-2.5 flex items-center gap-1 border-t border-white/10 pt-2">
            {(['auto', 'ultra', 'balanced', 'mobile'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSelectTier(m)}
                className={`flex-1 rounded px-1 py-0.5 text-[9px] uppercase tracking-wider transition-colors ${
                  overrideTier === m
                    ? 'bg-[#e89c31] font-semibold text-[#111318]'
                    : 'bg-white/5 text-[#a49d92] hover:bg-white/10'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

