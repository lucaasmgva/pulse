"use client";

import { Component, type ComponentType, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  resetKey?: string;
  fallback: ComponentType<{ reset: () => void }>;
};

type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(previous: Props, state: State) {
    if (
      state.error &&
      this.state.error &&
      previous.resetKey !== this.props.resetKey
    ) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      const Fallback = this.props.fallback;
      return <Fallback reset={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}
