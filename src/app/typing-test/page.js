"use client";

import { useState } from "react";

export default function TypingTest() {
  const [v, setV] = useState("");

  return (
    <div style={{ padding: 40 }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, color: "white" }}>Typing Test</h1>
      <p style={{ color: "white", fontWeight: 700 }}>
        If typing fails here too, it’s not your app code.
      </p>
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Type here"
        style={{
          marginTop: 16,
          padding: 12,
          fontSize: 20,
          width: 420,
          color: "#fff",
          background: "#16213a",
          border: "1px solid #22304f",
          borderRadius: 12,
          outline: "none",
        }}
      />
      <div style={{ marginTop: 12, color: "white", fontWeight: 800 }}>
        Value: {JSON.stringify(v)}
      </div>
    </div>
  );
}
