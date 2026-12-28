import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet, Image } from 'react-native';
import { colors, font } from './theme';

export function Photo({ uri, style, resizeMode = 'cover' }) {
  const [failed, setFailed] = React.useState(false);
  const fallbackUri = 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1000&q=80';
  return <Image source={{ uri: failed ? fallbackUri : uri }} onError={() => setFailed(true)} resizeMode={resizeMode} style={[{ backgroundColor: colors.surface2 }, style]} />;
}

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
        solid ? { backgroundColor: colors.gold } : { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.gold },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      <AppText bold style={{ color: solid ? colors.onGold : colors.gold2, textAlign: 'center', fontSize: 15 }}>
        {title}
      </AppText>
    </TouchableOpacity>
  );
}

export function Chip({ title, active, onPress }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[s.chip, active && { backgroundColor: colors.gold, borderColor: colors.gold }]}
    >
      <AppText bold={active} style={{ color: active ? colors.onGold : colors.text, fontSize: 13 }}>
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
      <AppText style={{ color: colors.gold2, fontSize: 11 }}>{children}</AppText>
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
    paddingHorizontal: 13,
    borderRadius: 99,
    marginStart: 6,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  tag: { backgroundColor: colors.surface2, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' },
});
