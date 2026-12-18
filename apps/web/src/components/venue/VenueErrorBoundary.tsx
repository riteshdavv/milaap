"use client";

import React from "react";

type State = { hasError: boolean; message: string };

export class VenueErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-0 bg-midnight flex items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-2 border border-champagne/30 rounded-2xl p-6 bg-espresso/60">
            <p className="text-champagne text-xs uppercase tracking-widest">
              3D Venue Fallback
            </p>
            <p className="text-ivory text-sm">
              WebGL 3D rendering is unavailable in this browser session ({this.state.message}).
              Planning controls and the OR-Tools solver remain fully active.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
