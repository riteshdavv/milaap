"use client";

import { useRef, useState } from "react";
import { Upload, X, FileSpreadsheet, RotateCcw, CheckCircle2, AlertTriangle } from "lucide-react";
import { parseGuestsCsv, type CsvImportResult } from "@/lib/importGuestsCsv";
import { usePlanningStore } from "@/stores/planningStore";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function CsvImportModal({ open, onClose }: Props) {
  const importGuests = usePlanningStore((s) => s.importGuests);
  const loadDefaultDataset = usePlanningStore((s) => s.loadDefaultDataset);
  const eventId = usePlanningStore((s) => s.eventId);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvImportResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParseError(null);
    try {
      const text = await file.text();
      const result = parseGuestsCsv(text, eventId);
      setPreview(result);
    } catch (err) {
      setPreview(null);
      setParseError(err instanceof Error ? err.message : "Failed to parse CSV");
    }
  };

  const handleConfirmImport = () => {
    if (!preview) return;
    importGuests(
      preview.guests,
      fileName ? `${fileName} (${preview.summary.total} Guests)` : undefined
    );
    setPreview(null);
    setFileName(null);
    onClose();
  };

  const handleResetDemo = async () => {
    await loadDefaultDataset();
    setPreview(null);
    setFileName(null);
    setParseError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="luxury-panel w-full max-w-md rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
            <h2 className="font-serif text-xl text-white font-semibold">Import Guest CSV</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-softgrey/80 leading-relaxed">
            Upload a CSV with <code className="text-champagne">name</code>,{" "}
            <code className="text-champagne">group_id</code>,{" "}
            <code className="text-champagne">warmth</code>,{" "}
            <code className="text-champagne">requires_accessible_table</code>,{" "}
            <code className="text-champagne">must_sit_with</code>, and{" "}
            <code className="text-champagne">cannot_sit_with</code> columns (matching{" "}
            <code className="text-zinc-300">datasets/sample-guests.csv</code>).
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-6 rounded-xl border border-dashed border-white/20 bg-white/[0.03] hover:bg-white/[0.06] transition-colors flex flex-col items-center justify-center gap-2 text-zinc-200"
          >
            <Upload className="w-5 h-5 text-amber-200" />
            <span className="font-medium">
              {fileName ? `Selected: ${fileName}` : "Choose Guest CSV File"}
            </span>
            <span className="text-[11px] text-zinc-400">Runs locally in browser</span>
          </button>

          {parseError && (
            <div className="p-3 rounded-xl bg-terracotta/20 border border-terracotta/45 text-ivory flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {preview && (
            <div className="p-3.5 rounded-xl bg-espresso/60 border border-sage/30 space-y-2">
              <div className="flex items-center gap-1.5 text-sage font-semibold uppercase text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" /> Ready to Import
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-midnight/70">
                  <div className="text-base font-serif text-white">{preview.summary.total}</div>
                  <div className="text-[10px] text-softgrey/70">Guests</div>
                </div>
                <div className="p-2 rounded-lg bg-midnight/70">
                  <div className="text-base font-serif text-champagne">{preview.summary.groups}</div>
                  <div className="text-[10px] text-softgrey/70">Groups</div>
                </div>
                <div className="p-2 rounded-lg bg-midnight/70">
                  <div className="text-base font-serif text-sky-300">
                    {preview.summary.accessible}
                  </div>
                  <div className="text-[10px] text-softgrey/70">Access</div>
                </div>
                <div className="p-2 rounded-lg bg-midnight/70">
                  <div className="text-base font-serif text-amber-200">
                    {preview.summary.highWarmth}
                  </div>
                  <div className="text-[10px] text-softgrey/70">Warmth</div>
                </div>
              </div>
              {preview.warnings.length > 0 && (
                <p className="text-[11px] text-amber-200/80">
                  {preview.warnings.length} row(s) skipped due to missing names.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={handleResetDemo}
              className="btn-glass px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 text-zinc-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset 400-Guest Demo
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-glass px-3.5 py-2 rounded-xl text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!preview}
                onClick={handleConfirmImport}
                className="btn-champagne px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
              >
                Load Roster
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
