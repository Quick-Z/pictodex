import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ChunkIcon } from "../lib/types";

interface Props {
  icons: ChunkIcon[];
  title: string;
  labelClose: string;
  onClose: () => void;
}

interface Node {
  icon: ChunkIcon;
  group: string;
  x: number;
  y: number;
}

function buildGraph(icons: ChunkIcon[]): { nodes: Node[]; edges: [number, number][] } {
  const limited = icons.slice(0, 600);
  const groups = new Map<string, ChunkIcon[]>();
  for (const icon of limited) {
    const key = icon.name.split(/[-_0-9]/)[0] ?? icon.name;
    const list = groups.get(key) ?? [];
    list.push(icon);
    groups.set(key, list);
  }

  const nodes: Node[] = [];
  const clusterCount = Math.max(1, groups.size);
  const clusterRadius = 480;
  let groupIndex = 0;
  for (const [group, list] of groups) {
    const angle = (groupIndex / clusterCount) * Math.PI * 2;
    const cx = Math.cos(angle) * clusterRadius;
    const cy = Math.sin(angle) * clusterRadius;
    const radius = 18 + Math.sqrt(list.length) * 12;
    list.forEach((icon, index) => {
      const local = (index / Math.max(1, list.length)) * Math.PI * 2;
      const ring = Math.sqrt(index) * 10;
      nodes.push({
        icon,
        group,
        x: cx + Math.cos(local) * (ring % radius),
        y: cy + Math.sin(local) * (ring % radius),
      });
    });
    groupIndex++;
  }

  const wordIndex = new Map<string, number[]>();
  nodes.forEach((node, index) => {
    for (const word of node.icon.name.split(/[-_]/).filter(Boolean)) {
      const list = wordIndex.get(word) ?? [];
      list.push(index);
      wordIndex.set(word, list);
    }
  });
  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];
  for (const list of wordIndex.values()) {
    for (let i = 0; i < Math.min(list.length, 8); i++) {
      for (let j = i + 1; j < Math.min(list.length, 8); j++) {
        const a = list[i]!;
        const b = list[j]!;
        const key = a < b ? `${a}:${b}` : `${b}:${a}`;
        if (edgeSet.has(key)) continue;
        edgeSet.add(key);
        edges.push([a, b]);
        if (edges.length > 1600) return { nodes, edges };
      }
    }
  }
  return { nodes, edges };
}

export default function GraphView({ icons, title, labelClose, onClose }: Props) {
  const { nodes, edges } = useMemo(() => buildGraph(icons), [icons]);
  const [view, setView] = useState({ x: -650, y: -650, size: 1300 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function zoom(delta: number) {
    setView((current) => ({
      ...current,
      size: Math.min(4000, Math.max(200, current.size + delta)),
    }));
  }

  return (
    <div class="fixed inset-0 z-[60] bg-bg" role="dialog" aria-modal="true" aria-label={title}>
      <div class="absolute inset-x-0 top-0 z-10 flex h-12 items-center justify-between border-b border-border bg-bg/95 px-4 backdrop-blur">
        <p class="text-small text-text">
          {title} <span class="text-caption text-tertiary">{nodes.length}</span>
        </p>
        <div class="flex items-center gap-1">
          <button type="button" class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring" aria-label="Zoom out" onClick={() => zoom(160)}>
            −
          </button>
          <button type="button" class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring" aria-label="Zoom in" onClick={() => zoom(-160)}>
            +
          </button>
          <button type="button" class="inline-flex h-8 items-center rounded-control border border-border px-2 text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={onClose}>
            {labelClose}
          </button>
        </div>
      </div>
      <svg
        class="h-full w-full touch-none"
        viewBox={`${view.x} ${view.y} ${view.size} ${view.size}`}
        onWheel={(event) => {
          event.preventDefault();
          zoom(event.deltaY > 0 ? 120 : -120);
        }}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y };
          (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const scale = view.size / window.innerWidth;
          setView((current) => ({
            ...current,
            x: drag.current!.vx - (event.clientX - drag.current!.x) * scale,
            y: drag.current!.vy - (event.clientY - drag.current!.y) * scale,
          }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <g stroke="var(--border)" stroke-width="1">
          {edges.map(([a, b], index) => {
            const from = nodes[a];
            const to = nodes[b];
            if (!from || !to) return null;
            return <line key={index} x1={from.x} y1={from.y} x2={to.x} y2={to.y} opacity="0.35" />;
          })}
        </g>
        {nodes.map((node) => (
          <g key={node.icon.name} transform={`translate(${node.x} ${node.y})`} class="group cursor-pointer">
            <title>{node.icon.name}</title>
            <circle r="14" fill="var(--bg-subtle)" stroke="var(--border)" />
            <g class="origin-center transition-transform duration-100 group-hover:scale-150">
              <svg
                x="-8"
                y="-8"
                width="16"
                height="16"
                viewBox={`0 0 ${node.icon.width} ${node.icon.height}`}
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: node.icon.body }}
              />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
