// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { renderHook, act } from "@testing-library/react";
import { StoreProvider, useStore } from "./store";
import type { ScanRun } from "./types";

const wrapper = ({ children }: { children: React.ReactNode }) => <StoreProvider>{children}</StoreProvider>;
beforeEach(() => localStorage.clear());

describe("store", () => {
  it("adds, dedupes, and removes scope entries", () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => result.current.addScope("10.0.0.0/24", "lab"));
    act(() => result.current.addScope("10.0.0.0/24"));
    expect(result.current.scope.length).toBe(1);
    const id = result.current.scope[0].id;
    act(() => result.current.removeScope(id));
    expect(result.current.scope.length).toBe(0);
  });
  it("toggles demo and expert mode", () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    expect(result.current.demoMode).toBe(false);
    expect(result.current.expertMode).toBe(false);
    act(() => result.current.setDemoMode(true));
    act(() => result.current.setExpertMode(true));
    expect(result.current.demoMode).toBe(true);
    expect(result.current.expertMode).toBe(true);
  });
  it("upserts, appends output to, patches, and clears runs", () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    const run: ScanRun = { id: "r1", toolId: "nmap", presetId: "quick", target: "x", argv: [], state: "running", startedAt: 0, output: "", findings: [] };
    act(() => result.current.upsertRun(run));
    act(() => result.current.appendOutput("r1", "line\n"));
    expect(result.current.runs[0].output).toBe("line\n");
    act(() => result.current.patchRun("r1", { state: "done" }));
    expect(result.current.runs[0].state).toBe("done");
    act(() => result.current.clearRuns());
    expect(result.current.runs.length).toBe(0);
  });
  it("maps tool status by id", () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    act(() => result.current.setToolStatus([{ id: "nmap", installed: true }]));
    expect(result.current.toolStatus.nmap.installed).toBe(true);
  });
});
