import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radii, typography, layout } from '../theme/tokens';

export function Card({ children, style, accent }) {
  const { theme } = useTheme();
  return (
    <View style={[{
      backgroundColor: theme.surface,
      borderRadius: radii.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
      ...Platform.select({
        web: { boxShadow: `0 3px 14px ${theme.shadow}08` },
        default: { shadowColor: theme.shadow, shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
      }),
      ...(accent ? { borderTopWidth: 3, borderTopColor: accent } : {}),
    }, style]}>
      {children}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', style, disabled, accessibilityLabel }) {
  const { theme } = useTheme();
  const isPrimary = variant === 'primary';
  const isGhost = variant === 'ghost';
  const isDanger = variant === 'danger';
  const bg = isPrimary ? theme.primary : isDanger ? theme.dangerSoft : 'transparent';
  const color = isPrimary ? theme.primaryText : isDanger ? theme.danger : theme.primary;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.82}
      style={[{
        backgroundColor: bg,
        paddingVertical: 13,
        paddingHorizontal: 16,
        borderRadius: radii.md,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 46,
        opacity: disabled ? 0.48 : 1,
        borderWidth: variant === 'secondary' || isDanger ? 1 : 0,
        borderColor: isDanger ? theme.danger : theme.primary,
      }, style]}
    >
      <Text style={{ color, fontWeight: '700', fontSize: 15, textAlign: 'center' }}>{title}</Text>
    </TouchableOpacity>
  );
}

export function Input({ label, value, onChangeText, placeholder, keyboardType, secureTextEntry, style, multiline, onToggleSecure, onFocus, onBlur, ...rest }) {
  const { theme } = useTheme();
  const [focused, setFocused] = useState(false);
  const input = (
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        onFocus={e => {setFocused(true);onFocus?.(e);}}
        onBlur={e => {setFocused(false);onBlur?.(e);}}
        style={{
          backgroundColor: theme.elevated,
          color: theme.text,
          borderRadius: radii.md,
          paddingHorizontal: 14,
          paddingVertical: 12,
          minHeight: multiline ? 100 : 48,
          textAlignVertical: multiline ? 'top' : 'center',
          borderWidth: 1.5,
          borderColor: focused ? theme.focus : theme.border,
          fontSize: 15,
          ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}),
        }}
        {...rest}
      />
  );
  return (
    <View style={[{ marginBottom: spacing.md }, style]}>
      {label ? <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600', marginBottom: 6 }}>{label}</Text> : null}
      {onToggleSecure ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>{input}</View>
          <TouchableOpacity onPress={onToggleSecure} accessibilityRole="button" accessibilityLabel={secureTextEntry ? 'Show password' : 'Hide password'} style={{ paddingHorizontal: 10, paddingVertical: 12 }}>
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 12 }}>{secureTextEntry ? 'Show' : 'Hide'}</Text>
          </TouchableOpacity>
        </View>
      ) : input}
    </View>
  );
}

export function Heading({ children, size = 'h1', style }) {
  const { theme } = useTheme();
  return <Text style={[{ color: theme.text, fontFamily: 'System' }, typography[size] || typography.h1, style]}>{children}</Text>;
}

export function Muted({ children, style }) {
  const { theme } = useTheme();
  return <Text style={[{ color: theme.muted, fontSize: 13, lineHeight: 19 }, style]}>{children}</Text>;
}

export function Row({ children, style }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Spacer({ size = 'md' }) {
  const s = spacing[size] || spacing.md;
  return <View style={{ height: s }} />;
}

export function Badge({ label, tone = 'primary', style }) {
  const { theme } = useTheme();
  const bg = tone === 'success' ? theme.successSoft : tone === 'danger' ? theme.dangerSoft : tone === 'warning' ? theme.warningSoft : tone === 'accent' ? theme.accentSoft : theme.primarySoft;
  const color = tone === 'success' ? theme.success : tone === 'danger' ? theme.danger : tone === 'warning' ? theme.warning : tone === 'accent' ? theme.accent : theme.primary;
  return (
    <View style={[{ backgroundColor: bg, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }, style]}>
      <Text style={{ color, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, color, height = 10, trackColor, style }) {
  const { theme } = useTheme();
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <View style={[{ height, backgroundColor: trackColor || theme.border, borderRadius: height / 2, overflow: 'hidden' }, style]}>
      <View style={{ height, width: `${pct}%`, backgroundColor: color || theme.primary, borderRadius: height / 2 }} />
    </View>
  );
}

export function IconBadge({ icon, color, bg, size = 42 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: bg || 'rgba(47,107,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.46, color: color || '#2F6BFF', fontWeight: '700' }}>{icon}</Text>
    </View>
  );
}

export function Screen({ children, style, contentStyle, scroll = true }) {
  const { theme } = useTheme();
  const { width } = require('react-native').useWindowDimensions();
  const inner = (
    <View style={[{ width: Math.min(width, layout.maxWidth), maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingVertical: spacing.xl, ...contentStyle }, style]}>
      {children}
    </View>
  );
  if (!scroll) return <View style={{ flex: 1, backgroundColor: theme.bg }}>{inner}</View>;
  const { ScrollView } = require('react-native');
  return <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">{inner}</ScrollView>;
}

export function Chip({ label, active, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} style={{
      paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill,
      backgroundColor: active ? theme.primary : theme.surface,
      borderWidth: 1, borderColor: active ? theme.primary : theme.border,
    }}>
      <Text style={{ color: active ? theme.primaryText : theme.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Divider({ style }) {
  const { theme } = useTheme();
  return <View style={[{ height: 1, backgroundColor: theme.border, marginVertical: spacing.lg }, style]} />;
}

export function SectionHeader({ title, action, onAction }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
      <Heading size="h2">{title}</Heading>
      {action ? <TouchableOpacity onPress={onAction}><Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{action}</Text></TouchableOpacity> : null}
    </View>
  );
}

export function EmptyState({ title, body, action, onAction }) {
  const { theme } = useTheme();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
      <Text style={{ fontSize: 28, marginBottom: spacing.sm }}>🫧</Text>
      <Heading size="h3" style={{ textAlign: 'center' }}>{title}</Heading>
      {body ? <Muted style={{ textAlign: 'center', marginTop: 6 }}>{body}</Muted> : null}
      {action ? <Button title={action} onPress={onAction} variant="secondary" style={{ marginTop: spacing.md }} /> : null}
    </Card>
  );
}

export { StyleSheet };
