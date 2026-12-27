"use client";

import { useMemo, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Crosshair,
  ShieldAlert,
  ShieldCheck,
  Skull,
  UserX,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AttackGraphEdge,
  AttackGraphNode,
  VerifierOutput,
} from "@/types/security";

interface AttackGraphViewProps {
  nodes: AttackGraphNode[];
  edges: AttackGraphEdge[];
  verifier: VerifierOutput | null;
}

interface SecurityNodeData extends Record<string, unknown> {
  label: string;
  detail: string;
  kind: AttackGraphNode["kind"];
  visualState: "vulnerable" | "mitigated" | "neutral";
  line?: number;
  cwe?: string;
}

function SecurityNode({ data }: NodeProps<Node<SecurityNodeData>>) {
  const isMitigated = data.visualState === "mitigated";
  const isVuln = data.visualState === "vulnerable";

  const Icon =
    data.kind === "source"
      ? UserX
      : data.kind === "input"
        ? Workflow
        : data.kind === "control"
          ? ShieldCheck
          : data.kind === "impact"
            ? isMitigated
              ? ShieldCheck
              : Skull
            : isMitigated
              ? ShieldCheck
              : Crosshair;

  return (
    <div
      className={cn(
        "w-[192px] rounded-xl border px-3 py-2.5 shadow-lg transition-all duration-300",
        isMitigated
          ? "border-emerald-500/50 bg-[#081512]/95 shadow-[0_0_24px_-10px_rgba(16,185,129,0.75)]"
          : isVuln
            ? "border-rose-500/50 bg-[#170b11]/95 shadow-[0_0_24px_-10px_rgba(244,63,94,0.7)]"
            : "border-slate-700 bg-[#0d121d]/95"
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className={cn(
          "!h-2 !w-2 !border-0",
          isMitigated ? "!bg-emerald-400" : isVuln ? "!bg-rose-400" : "!bg-slate-500"
        )}
      />

      <div className="flex items-start gap-2">
        <div
          className={cn(
            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border",
            isMitigated
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : isVuln
                ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                : "border-slate-700 bg-slate-800 text-slate-300"
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold text-slate-100">
            {data.label}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
            {data.detail}
          </p>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-1">
        <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">
          {data.kind}
        </span>
        <span
          className={cn(
            "rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase",
            isMitigated
              ? "bg-emerald-500/20 text-emerald-300"
              : isVuln
                ? "bg-rose-500/20 text-rose-300"
                : "bg-slate-800 text-slate-400"
          )}
        >
          {isMitigated ? "mitigated" : isVuln ? "exposed" : "neutral"}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className={cn(
          "!h-2 !w-2 !border-0",
          isMitigated ? "!bg-emerald-400" : isVuln ? "!bg-rose-400" : "!bg-slate-500"
        )}
      />
    </div>
  );
}

const nodeTypes = { security: SecurityNode };

export function AttackGraphView({
  nodes,
  edges,
  verifier,
}: AttackGraphViewProps) {
  const canShowMitigated =
    verifier !== null && verifier.verdict !== "needs_review";
  const [mode, setMode] = useState<"vulnerable" | "mitigated">(
    canShowMitigated ? "mitigated" : "vulnerable"
  );
  const [selectedNode, setSelectedNode] = useState<AttackGraphNode | null>(null);

  const effectiveMode: "vulnerable" | "mitigated" =
    mode === "mitigated" && canShowMitigated ? "mitigated" : "vulnerable";

  const remainingCwes = useMemo(
    () => new Set(verifier?.remainingFindings.map((f) => f.cwe) ?? []),
    [verifier]
  );

  // Clean deterministic left-to-right layered topology layout (zero overlapping nodes!)
  const { rfNodes, rfEdges } = useMemo(() => {
    const columnOrder: Record<AttackGraphNode["kind"], number> = {
      source: 0,
      input: 1,
      control: 2,
      sink: 2,
      impact: 3,
    };

    const grouped = new Map<number, AttackGraphNode[]>();
    for (const n of nodes) {
      const col = columnOrder[n.kind] ?? 2;
      const list = grouped.get(col) ?? [];
      list.push(n);
      grouped.set(col, list);
    }

    const colX = [20, 305, 595, 880];
    const rowGap = 118;

    const layoutNodes: Array<Node<SecurityNodeData>> = [];
    for (const [col, list] of grouped.entries()) {
      const totalHeight = Math.max(0, (list.length - 1) * rowGap);
      const startY = Math.max(24, 210 - totalHeight / 2);

      list.forEach((n, idx) => {
        const stillVuln =
          effectiveMode === "vulnerable"
            ? n.status === "vulnerable"
            : n.cwe
              ? remainingCwes.has(n.cwe)
              : false;

        const visualState: SecurityNodeData["visualState"] =
          n.kind === "source"
            ? effectiveMode === "mitigated"
              ? "neutral"
              : "vulnerable"
            : stillVuln
              ? "vulnerable"
              : effectiveMode === "mitigated"
                ? "mitigated"
                : n.status;

        layoutNodes.push({
          id: n.id,
          type: "security",
          position: { x: colX[col] ?? col * 245, y: startY + idx * rowGap },
          data: {
            label: n.label,
            detail: n.detail,
            kind: n.kind,
            visualState,
            line: n.line,
            cwe: n.cwe,
          },
        });
      });
    }

    const nodeStateMap = new Map(
      layoutNodes.map((n) => [n.id, n.data.visualState])
    );

    const layoutEdges: Edge[] = edges.map((e) => {
      const targetState = nodeStateMap.get(e.target);
      const mitigated =
        effectiveMode === "mitigated" && targetState !== "vulnerable";
      const color = mitigated ? "#10b981" : "#f43f5e";

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: mitigated ? "BLOCKED" : e.label,
        animated: !mitigated,
        style: {
          stroke: color,
          strokeWidth: mitigated ? 2 : 2.2,
          strokeDasharray: mitigated ? "6 4" : undefined,
        },
        labelStyle: {
          fill: mitigated ? "#6ee7b7" : "#fda4af",
          fontSize: 9,
          fontFamily: "var(--font-mono)",
          fontWeight: 600,
        },
        labelBgStyle: {
          fill: "#070a11",
          fillOpacity: 0.9,
        },
        labelBgPadding: [4, 2],
        labelBgBorderRadius: 4,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
          width: 14,
          height: 14,
        },
      };
    });

    return { rfNodes: layoutNodes, rfEdges: layoutEdges };
  }, [nodes, edges, effectiveMode, remainingCwes]);

  return (
    <div className="space-y-3">
      {/* Mode Switch Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070a11] p-1">
          <button
            type="button"
            onClick={() => setMode("vulnerable")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition",
              effectiveMode === "vulnerable"
                ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/40"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Before Patch (Attack Path)
          </button>

          <button
            type="button"
            disabled={!canShowMitigated}
            onClick={() => setMode("mitigated")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition",
              effectiveMode === "mitigated"
                ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40"
                : "text-slate-400 hover:text-slate-200",
              !canShowMitigated && "cursor-not-allowed opacity-40"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            After Patch (Mitigated)
          </button>
        </div>

        <span className="font-mono text-[10px] text-slate-500">
          Drag / zoom graph · Click any node to inspect
        </span>
      </div>

      {/* Interactive Canvas */}
      <div className="agentred-flow h-[410px] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#05070c]">
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.16 }}
          minZoom={0.45}
          maxZoom={1.5}
          nodesDraggable
          nodesConnectable={false}
          onNodeClick={(_, rfNode) => {
            const found = nodes.find((item) => item.id === rfNode.id) ?? null;
            setSelectedNode(found);
          }}
        >
          <Background color="rgba(148,163,184,0.12)" gap={20} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      {/* Clicked node inspector */}
      {selectedNode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#070a11] px-3.5 py-2.5 text-xs">
          <div>
            <span className="font-semibold text-white">{selectedNode.label}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span className="text-slate-300">{selectedNode.detail}</span>
          </div>
          {selectedNode.line && (
            <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              Line {selectedNode.line}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
