"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { CHARACTERS, OVERVIEW_GUIDE_DIALOGUE } from "@/data/characters";
import { useDialogueStore } from "@/stores/dialogueStore";
import { useExperienceStore } from "@/stores/experienceStore";
import type { CharacterId } from "@/types/milaap";

const CAST_ORDER: CharacterId[] = ["ananya", "meera", "kabir"];

const STORY_HIGHLIGHTS = [
  "Royal Winter Pavilion",
  "400 guests",
  "50 tables",
  "heated central tables",
  "Heated Centre",
  "cold draught",
  "Uncle Raj and Uncle Dev",
  "Uncle Raj",
  "Uncle Dev",
  "Dada Ji",
  "Dadi Ji",
  "Nana Ji",
  "Nani Ji",
  "wheelchair-accessible",
  "OR-Tools + Step Functions",
  "zero violations",
  "zero hard-constraint violations",
  "4 brass patio heaters",
  "Optimise",
  "Normal",
  "Winter",
  "Access",
  "Seating",
  "Assistant",
  "Guests",
  "Late RSVP",
  "2D",
  "3D",
];

function renderHighlightedText(text: string) {
  if (!text) return null;
  const escaped = STORY_HIGHLIGHTS.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const isMatch = STORY_HIGHLIGHTS.some((h) => h.toLowerCase() === part.toLowerCase());
    if (!isMatch) return <span key={idx}>{part}</span>;
    return (
      <span
        key={idx}
        className="text-amber-200 font-medium underline decoration-amber-300/35 underline-offset-4"
      >
        {part}
      </span>
    );
  });
}

export function DialogueBox() {
  const active = useDialogueStore((s) => s.active);
  const currentId = useDialogueStore((s) => s.currentId);
  const lines = useDialogueStore((s) => s.lines);
  const orderedIds = useDialogueStore((s) => s.orderedIds);
  const history = useDialogueStore((s) => s.history);
  const advance = useDialogueStore((s) => s.advance);
  const goBack = useDialogueStore((s) => s.goBack);
  const jumpTo = useDialogueStore((s) => s.jumpTo);
  const startSequence = useDialogueStore((s) => s.startSequence);
  const close = useDialogueStore((s) => s.close);

  const setScene = useExperienceStore((s) => s.setScene);
  const setCameraMode = useExperienceStore((s) => s.setCameraMode);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);
  const inspectTable = useExperienceStore((s) => s.inspectTable);

  const line = currentId ? lines[currentId] : null;
  const [displayedCount, setDisplayedCount] = useState(0);
  const [imgError, setImgError] = useState(false);

  // Preload all character portraits once on mount so dialogue switches are instant
  useEffect(() => {
    const urls = new Set<string>();
    Object.values(CHARACTERS).forEach((char) => {
      Object.values(char.portraits).forEach((url) => urls.add(url));
    });
    urls.forEach((url) => {
      const img = new window.Image();
      img.src = url;
    });
  }, []);

  useEffect(() => {
    setDisplayedCount(0);
    setImgError(false);
  }, [currentId]);

  useEffect(() => {
    if (!active || !line) return;
    if (displayedCount >= line.text.length) return;
    const timer = window.setTimeout(() => {
      setDisplayedCount((c) => Math.min(line.text.length, c + 2));
    }, 14);
    return () => window.clearTimeout(timer);
  }, [active, line, displayedCount]);

  useEffect(() => {
    if (!active || !line) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (displayedCount < line.text.length) {
          setDisplayedCount(line.text.length);
        } else if (!line.choices || line.choices.length === 0) {
          advance();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, line, displayedCount, advance]);

  if (!active || !line) return null;

  const char = CHARACTERS[line.characterId];
  const portraitSrc = char.portraits[line.expression] ?? char.portraits.neutral;
  const isFinished = displayedCount >= line.text.length;
  const currentIndex = currentId ? Math.max(0, orderedIds.indexOf(currentId)) : 0;

  const handleChoice = (choice: NonNullable<typeof line.choices>[number]) => {
    if (choice.action === "enter_venue") {
      setScene("venue_overview");
      setCameraMode("overview");
      startSequence(OVERVIEW_GUIDE_DIALOGUE);
      return;
    }
    if (choice.action === "open_assistant") {
      close();
      setScene("venue_overview");
      setCameraMode("overview");
      setActiveDrawer("assistant");
      return;
    }
    if (choice.action === "inspect_table" && choice.tableId) {
      close();
      inspectTable(choice.tableId);
      return;
    }
    if (choice.action === "open_architecture") {
      close();
      setActiveDrawer("architecture");
      return;
    }
    if (choice.action === "close") {
      close();
      return;
    }
    if (choice.next) {
      jumpTo(choice.next);
    } else {
      advance();
    }
  };

  const liftForBottomHud = Boolean(line.pointer);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 pointer-events-none flex justify-center px-4 transition-all duration-300 ${
        liftForBottomHud ? "pb-20" : "pb-5"
      }`}
    >
      <div className="relative w-full max-w-5xl pointer-events-auto">
        {/* Visual-Novel Character Portrait Stage (Transparent Cutout + Drop Shadow, No Box) */}
        <div
          key={`${char.id}-${line.expression}`}
          className="absolute bottom-0 right-1 md:right-4 z-20 w-52 h-72 sm:w-64 sm:h-[22rem] md:w-80 md:h-[26rem] lg:w-[22rem] lg:h-[29rem] pointer-events-none select-none animate-in fade-in slide-in-from-bottom-3 duration-300"
        >
          {!imgError ? (
            <img
              src={portraitSrc}
              alt={char.name}
              onError={() => setImgError(true)}
              className="w-full h-full object-contain object-bottom drop-shadow-[0_18px_32px_rgba(0,0,0,0.85)]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-amber-100 font-serif text-5xl drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]">
              {char.name[0]}
            </div>
          )}
        </div>

        {/* Top Row: Raised Nameplate + Cast Presence Chips */}
        <div className="relative z-30 flex items-center justify-between pr-52 sm:pr-68 md:pr-84 lg:pr-[23.5rem] ml-4 -mb-3">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-zinc-900/95 border border-amber-200/20 shadow-lg backdrop-blur-md">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: char.accentColor,
                boxShadow: `0 0 8px ${char.accentColor}`,
              }}
            />
            <span
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: char.accentColor }}
            >
              {char.name}
            </span>
            <span className="h-3 w-px bg-white/15" />
            <span className="text-[11px] text-zinc-400 font-medium">
              {char.role}
            </span>
          </div>

          {/* Mini Cast Presence Strip */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950/85 border border-white/10 backdrop-blur-md shadow-md">
            {CAST_ORDER.map((cid) => {
              const member = CHARACTERS[cid];
              const isSpeaking = cid === char.id;
              return (
                <div
                  key={cid}
                  title={`${member.name} · ${member.role}`}
                  className={`relative w-6 h-6 rounded-full overflow-hidden transition-all duration-300 ${isSpeaking ? "scale-110 opacity-100" : "opacity-40 grayscale-[40%]"
                    }`}
                  style={{
                    boxShadow: isSpeaking ? `0 0 0 2px ${member.accentColor}` : "0 0 0 1px rgba(255,255,255,0.15)",
                  }}
                >
                  <img
                    src={member.portraits.neutral}
                    alt={member.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Comic / Visual-Novel Dialogue Frame */}
        <div
          onClick={() => {
            if (!isFinished) {
              setDisplayedCount(line.text.length);
            } else if (!line.choices || line.choices.length === 0) {
              advance();
            }
          }}
          className="relative z-10 luxury-panel rounded-2xl px-7 pt-7 pb-5 pr-52 sm:pr-68 md:pr-84 lg:pr-[23.5rem] cursor-pointer overflow-visible border border-amber-200/20 shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
        >
          {/* Left Speaker Accent Stripe */}
          <div
            className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full transition-colors duration-300"
            style={{ backgroundColor: char.accentColor }}
          />

          {/* Subtle Ornamental Gold Corner Flourishes */}
          <span className="pointer-events-none absolute top-2 left-2.5 w-3 h-3 border-t border-l border-amber-200/35 rounded-tl" />
          <span className="pointer-events-none absolute bottom-2 left-2.5 w-3 h-3 border-b border-l border-amber-200/35 rounded-bl" />

          {/* Comic Speech-Bubble Tail pointing toward Portrait */}
          <div
            className="hidden sm:block pointer-events-none absolute top-10 right-52 sm:right-64 md:right-80 lg:right-[22rem] w-4 h-4 rotate-45 bg-zinc-900/95 border-t border-r border-amber-200/25 z-20"
            style={{ transform: "translateX(50%) rotate(45deg)" }}
          />

          <p className="text-ivory text-base md:text-lg leading-relaxed min-h-[3.8rem]">
            {renderHighlightedText(line.text.slice(0, displayedCount))}
            {!isFinished && (
              <span className="inline-block w-0.5 h-5 ml-0.5 align-middle bg-amber-200 animate-pulse" />
            )}
          </p>

          {isFinished && line.choices && line.choices.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex flex-wrap gap-3">
                {line.choices.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => handleChoice(c)}
                    className="btn-champagne px-5 py-2.5 rounded-xl font-semibold text-sm shadow-md"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={goBack}
                  className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-zinc-400 hover:text-ivory transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Back</span>
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 flex items-center justify-between gap-4 text-[11px] text-champagne/80 tracking-wider uppercase">
              <div className="flex items-center gap-3">
                <span className="animate-pulse">
                  {isFinished ? "Click or press Space to continue ↓" : "Click to reveal"}
                </span>
                {orderedIds.length > 1 && (
                  <div className="hidden sm:flex items-center gap-1.5">
                    {orderedIds.map((id, idx) => (
                      <span
                        key={id}
                        className={`h-1.5 rounded-full transition-all duration-300 ${idx === currentIndex
                          ? "w-4 bg-amber-200"
                          : idx < currentIndex
                            ? "w-1.5 bg-amber-200/45"
                            : "w-1.5 bg-white/20"
                          }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3.5">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goBack();
                    }}
                    className="inline-flex items-center gap-1 text-zinc-400 hover:text-ivory transition-colors"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Back</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    close();
                    setScene("venue_overview");
                    setCameraMode("overview");
                  }}
                  className="text-softgrey/65 hover:text-ivory underline"
                >
                  Skip Intro
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
