"use client";
import React from 'react';

export function TextRevealCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <details className="pdf-preview"><summary>{title}</summary><div>{children}</div></details>;
}
