import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme/ThemeContext';
import { Mic, SymbolIcon } from '../../src/components/PaisaArt';

function Dock({ state, emitter, navigateToTab, descriptors }) {
  const { theme } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const selected = state.routes[state.index].name;
  const tabs = state.routes.filter(route => ['index', 'insights', 'wishlist'].includes(route.name));
  function open(route) {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (route.name !== selected && !event.defaultPrevented) navigateToTab(route.key);
  }
  return <View style={{ backgroundColor: theme.bg, paddingBottom: Math.max(10, bottom), paddingTop: 6 }}>
    <View style={{ width: '92%', maxWidth: 480, alignSelf: 'center', flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ flex: 1, flexDirection: 'row', padding: 5, backgroundColor: theme.surface, borderRadius: 36, borderWidth: 1, borderColor: theme.border, shadowColor: '#4776a8', shadowOpacity: .15, shadowRadius: 12, shadowOffset: {width:0,height:5} }}>
        {tabs.map(route => {
          const active = route.name === selected;
          const title = descriptors[route.key].options.title;
          const color = active ? theme.primary : theme.textSoft;
          return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }}
            onPress={() => open(route)} style={{ flex: 1, borderRadius: 30, height: 52, gap: 3, justifyContent: 'center', alignItems: 'center', backgroundColor: active ? theme.primarySoft : 'transparent' }}>
            <SymbolIcon name={title} active={active} color={color}/>
            <Text style={{ fontWeight: '700', fontSize: 12, color }}>{title}</Text>
          </Pressable>;
        })}
      </View>
      <Mic onPress={() => router.navigate({ pathname: '/(tabs)/agent', params: { mic: String(Date.now()) } })}/>
    </View>
  </View>;
}

export default function TabsLayout() {
  const { theme } = useTheme();
  return <Tabs tabBar={props => <Dock {...props}/>} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.bg } }}>
    <Tabs.Screen name="index" options={{ title: 'Home' }}/>
    <Tabs.Screen name="insights" options={{ title: 'Insights' }}/>
    <Tabs.Screen name="wishlist" options={{ title: 'Plan' }}/>
    <Tabs.Screen name="transactions" options={{ href: null }}/>
    <Tabs.Screen name="jars" options={{ href: null }}/>
    <Tabs.Screen name="budgets" options={{ href: null }}/>
    <Tabs.Screen name="agent" options={{ href: null }}/>
    <Tabs.Screen name="settings" options={{ href: null }}/>
  </Tabs>;
}
