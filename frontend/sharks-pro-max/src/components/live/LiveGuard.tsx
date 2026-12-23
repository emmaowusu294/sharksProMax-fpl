"use client";

import { Component, type ReactNode } from "react";

interface LiveGuardProps {
  // What to show when the live part breaks.
  fallback: ReactNode;
  children: ReactNode;
}

// If something in the live stories breaks while drawing them, only that part
// changes to the other stories. The table and the scores stay.
export default class LiveGuard extends Component<LiveGuardProps, { broke: boolean }> {
  state = { broke: false };

  static getDerivedStateFromError() {
    return { broke: true };
  }

  render() {
    return this.state.broke ? this.props.fallback : this.props.children;
  }
}
