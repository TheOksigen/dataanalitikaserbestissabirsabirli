"use client";

import * as React from "react";
import * as RechartsPrimitive from "recharts";
import { cn, formatNumber } from "@/lib/utils";

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    color?: string;
  };
};

type ChartContextProps = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />");
  }
  return context;
}

function ChartContainer({
  id,
  className,
  children,
  config,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig;
  children: React.ComponentProps<
    typeof RechartsPrimitive.ResponsiveContainer
  >["children"];
}) {
  const uniqueId = React.useId();
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`;

  const cssVars = Object.entries(config).reduce<Record<string, string>>(
    (acc, [key, value]) => {
      if (value.color) {
        acc[`--color-${key}`] = value.color;
      }
      return acc;
    },
    {}
  );

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        style={cssVars as React.CSSProperties}
        className={cn(
          "flex w-full min-w-0 justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line]:stroke-border/60",
          className
        )}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
        >
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
}

const ChartTooltip = RechartsPrimitive.Tooltip;

function ChartTooltipContent({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    dataKey?: string;
    value?: number;
    color?: string;
  }>;
  label?: string;
  formatter?: (value: number, name: string) => string;
}) {
  const { config } = useChart();
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-background border-border/80 min-w-[160px] rounded-lg border px-3 py-2 text-xs shadow-md">
      {label && <div className="mb-1.5 font-semibold text-foreground">{label}</div>}
      <div className="flex flex-col gap-1">
        {payload.map((item, idx) => {
          const key = String(item.dataKey || item.name || idx);
          const itemCfg = config[key];
          const displayLabel = itemCfg?.label ?? item.name ?? key;
          const val = Number(item.value ?? 0);
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  className="h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: item.color || itemCfg?.color }}
                />
                {displayLabel}
              </span>
              <span className="font-mono font-medium text-foreground">
                {formatter ? formatter(val, key) : formatNumber(val)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { ChartContainer, ChartTooltip, ChartTooltipContent };
