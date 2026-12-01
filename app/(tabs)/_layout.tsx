import React from 'react';
import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/BrandHeader';
import { colors } from '@/lib/shared/theme';

// Feather has the same outline style as the lucide icons the website previews use.
function TabBarIcon(props: {
  name: React.ComponentProps<typeof Feather>['name'];
  color: string;
  focused: boolean;
}) {
  return (
    <Feather
      size={22}
      name={props.name}
      color={props.color}
      style={props.focused ? { textShadowColor: props.color, textShadowRadius: 0.6 } : undefined}
    />
  );
}

/** Brand bar shown above every tab screen (logo, wordmark, signed-in name). */
function TabBrandHeader() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.card, paddingTop: insets.top }}>
      <BrandHeader />
    </View>
  );
}

export default function TabLayout() {
  const { t } = useTranslation('navigation');

  return (
    <Tabs
      screenOptions={{
        sceneStyle: {
          alignSelf: 'center',
          maxWidth: Platform.OS === 'web' ? 520 : undefined,
          width: '100%',
        },
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          alignSelf: 'center',
          backgroundColor: colors.card,
          borderTopColor: colors.cardBorder,
          height: 72,
          maxWidth: Platform.OS === 'web' ? 520 : undefined,
          paddingBottom: 10,
          paddingTop: 6,
          width: '100%',
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          lineHeight: 14,
        },
        headerShown: true,
        header: () => <TabBrandHeader />,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: t('dashboard'),
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="home" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="circles"
        options={{
          title: t('circles'),
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="users" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="create-circle"
        options={{
          title: t('create'),
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="plus-circle" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: t('activity'),
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="activity" color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('settings'),
          tabBarIcon: ({ color, focused }) => <TabBarIcon name="settings" color={color} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
