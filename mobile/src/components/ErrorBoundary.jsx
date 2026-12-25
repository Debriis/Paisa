import React from 'react';
import { Text, TouchableOpacity, ScrollView } from 'react-native';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (__DEV__) console.error('PAISA error boundary:', error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      const fallback = this.props.fallback;
      if (fallback) return fallback(this.state.error, this.reset);
      return (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
          <Text style={{ fontSize: 20, fontWeight: '700' }}>Something went wrong</Text>
          <Text style={{ color: '#666' }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </Text>
          <TouchableOpacity onPress={this.reset} style={{ padding: 12, backgroundColor: '#2563eb', borderRadius: 8, alignSelf: 'flex-start' }}>
            <Text style={{ color: 'white', fontWeight: '600' }}>Try again</Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }
    return this.props.children;
  }
}