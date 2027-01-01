"use client";

import I20DocumentVerificationTool from "@/components/tools/I20DocumentVerificationTool";
import { ToolPageFrame } from "@/components/tools/layout";

export default function I20DocumentVerificationPage() {
  return (
    <ToolPageFrame>
      <I20DocumentVerificationTool mode="standalone" showHeader />
    </ToolPageFrame>
  );
}
