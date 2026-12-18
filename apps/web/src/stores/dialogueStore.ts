import { create } from "zustand";
import type { DialogueLine } from "@/types/milaap";

type DialogueState = {
  active: boolean;
  lines: Record<string, DialogueLine>;
  orderedIds: string[];
  history: string[];
  currentId: string | null;
  startSequence: (lines: DialogueLine[], startId?: string) => void;
  advance: () => void;
  goBack: () => void;
  jumpTo: (id: string) => void;
  close: () => void;
};

export const useDialogueStore = create<DialogueState>((set, get) => ({
  active: false,
  lines: {},
  orderedIds: [],
  history: [],
  currentId: null,

  startSequence: (lines, startId) => {
    const map: Record<string, DialogueLine> = {};
    const orderedIds: string[] = [];
    for (const line of lines) {
      map[line.id] = line;
      orderedIds.push(line.id);
    }
    set({
      active: true,
      lines: map,
      orderedIds,
      history: [],
      currentId: startId ?? lines[0]?.id ?? null,
    });
  },

  advance: () => {
    const { currentId, lines, history } = get();
    if (!currentId) return;
    const line = lines[currentId];
    if (line?.next && lines[line.next]) {
      set({ currentId: line.next, history: [...history, currentId] });
    } else {
      set({ active: false, currentId: null, history: [] });
    }
  },

  goBack: () => {
    const { history, lines } = get();
    if (history.length === 0) return;
    const prevId = history[history.length - 1];
    if (prevId && lines[prevId]) {
      set({ currentId: prevId, history: history.slice(0, -1) });
    }
  },

  jumpTo: (id) => {
    const { lines, currentId, history } = get();
    if (lines[id]) {
      set({
        currentId: id,
        history: currentId ? [...history, currentId] : history,
      });
    } else {
      set({ active: false, currentId: null, history: [] });
    }
  },

  close: () => set({ active: false, currentId: null, history: [] }),
}));
