import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { colors, font } from './theme';

export function AppText({ style, bold, children, ...rest }) {
  return (
    <Text
      {...rest}
      style={[{ color: colors.text, fontFamily: bold ? font.bold : font.regular, textAlign: 'right', writingDirection: 'rtl' }, style]}
    >
      {children}
    </Text>
  );
}

export function Button({ title, onPress, variant = 'solid', style, disabled }) {
  const solid = variant === 'solid';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[
        s.btn,
        solid
          ? { backgroundColor: colors.accent }
          : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      <AppText bold style={{ color: solid ? colors.onAccent : colors.text, textAlign: 'center', fontSize: 15 }}>
        {title}
      </AppText>
    </TouchableOpacity>
  );
}

export function Chip({ title, active, onPress }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[s.chip, active && { backgroundColor: colors.text, borderColor: colors.text }]}
    >
      <AppText bold={active} style={{ color: active ? '#ffffff' : colors.steel, fontSize: 13 }}>
        {title}
      </AppText>
    </TouchableOpacity>
  );
}

export function Card({ children, style, onPress }) {
  const Wrap = onPress ? TouchableOpacity : View;
  return (
    <Wrap onPress={onPress} style={[s.card, style]}>
      {children}
    </Wrap>
  );
}

export function Tag({ children }) {
  return (
    <View style={s.tag}>
      <AppText style={{ color: colors.accentDark, fontSize: 11 }}>{children}</AppText>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { paddingVertical: 13, borderRadius: 10, width: '100%' },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 7,
    paddingHorizontal: 15,
    borderRadius: 6,
    marginStart: 6,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    shadowColor: colors.text,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  tag: {
    backgroundColor: colors.badgeBg,
    borderWidth: 1,
    borderColor: colors.badgeLine,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
});
