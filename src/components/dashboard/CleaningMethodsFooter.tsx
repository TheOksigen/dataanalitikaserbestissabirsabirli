"use client";

import * as React from "react";
import { ArrowRight, Code2, Play } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CleaningDemoItem {
  id: string;
  title: string;
  column: string;
  code: string;
  samples: string[];
  run: (input: string) => string;
}

function formatReadableOutput(raw: string): string {
  // Add readable spacing around JSON colons/commas so wrap happens cleanly between tokens
  if (raw.startsWith("{") || raw.startsWith("[")) {
    try {
      const parsed = JSON.parse(raw);
      return JSON.stringify(parsed)
        .replace(/,"/g, ', "')
        .replace(/":/g, '": ');
    } catch {
      return raw;
    }
  }
  return raw;
}

function CleaningDemoCard({ item }: { item: CleaningDemoItem }) {
  const [rawInput, setRawInput] = React.useState(item.samples[0] ?? "");
  const output = React.useMemo(
    () => formatReadableOutput(item.run(rawInput)),
    [item, rawInput]
  );

  return (
    <div className="min-w-0 rounded-lg border bg-card p-3.5 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-semibold text-foreground">
          {item.title}
        </span>
        <Badge variant="outline" className="font-mono text-[10px]">
          {item.column}
        </Badge>
      </div>

      {/* Actual JS Method Code */}
      <pre className="min-w-0 overflow-hidden whitespace-pre-wrap break-words rounded-md bg-muted px-3 py-2.5 font-mono text-[11px] leading-relaxed text-foreground">
        <code>{item.code}</code>
      </pre>

      {/* Interactive Input -> Output Pipeline */}
      <div className="min-w-0 flex flex-col gap-2 rounded-md border bg-muted/25 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Nümunələr:
          </span>
          {item.samples.map((smp) => (
            <Button
              key={smp}
              type="button"
              size="sm"
              variant={rawInput === smp ? "default" : "outline"}
              className="h-6 max-w-full truncate px-2 font-mono text-[10px]"
              onClick={() => setRawInput(smp)}
            >
              {JSON.stringify(smp)}
            </Button>
          ))}
        </div>

        <div className="grid min-w-0 grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-1">
            <label className="text-[10px] font-medium text-muted-foreground">
              Xam Giriş (Input)
            </label>
            <input
              type="text"
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              className="h-8 w-full min-w-0 rounded border border-border bg-muted/60 px-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>

          <div className="flex items-center justify-center pt-1 sm:pt-4">
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-foreground">
              <Play className="h-2.5 w-2.5" />
              <ArrowRight className="h-3 w-3" />
            </span>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label className="text-[10px] font-medium text-muted-foreground">
              Təmiz Çıxış (Output)
            </label>
            <div className="flex min-h-8 min-w-0 items-center rounded border border-border bg-secondary px-2.5 py-1.5 font-mono text-xs font-medium text-foreground whitespace-pre-wrap break-words">
              {output}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CleaningMethodsFooter({
  pageTitle,
  items,
}: {
  pageTitle: string;
  items: CleaningDemoItem[];
}) {
  return (
    <Card className="min-w-0 border-dashed bg-muted/15">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Code2 className="h-4 w-4 text-primary shrink-0" />
          <span>
            {pageTitle} — İstifadə Olunan JS Data Təmizləmə Metodları (Kod + Canlı Giriş → Çıxış)
          </span>
        </CardTitle>
        <CardDescription className="text-xs">
          Bu səhifədəki məlumatlar <code className="font-mono">etl/clean_and_model.js</code> içindəki aşağıdakı JavaScript metodlarından keçərək təmizlənir. Nümunəyə klikləyin və ya özünüz dəyər yazıb nəticəni yoxlayın:
        </CardDescription>
      </CardHeader>
      <CardContent className="grid min-w-0 grid-cols-1 gap-3.5 lg:grid-cols-2">
        {items.map((item) => (
          <CleaningDemoCard key={item.id} item={item} />
        ))}
      </CardContent>
    </Card>
  );
}
