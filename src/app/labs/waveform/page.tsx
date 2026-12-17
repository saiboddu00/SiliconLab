"use client";

import React from "react";
import { VcdWaveformViewer } from "@/components/waveform/VcdWaveformViewer";
import { SectionHeader } from "@/components/ui";

export default function WaveformViewerPage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        badge="IEEE-1364 VCD Viewer"
        title="Professional Digital Waveform Viewer"
        subtitle="Inspect genuine simulation VCD dumps, buses in binary/decimal/hex, X/Z states, cursors, and edge timing."
      />
      <VcdWaveformViewer />
    </div>
  );
}
