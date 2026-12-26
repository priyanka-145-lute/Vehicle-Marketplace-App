import React, {useState} from 'react';
import {Modal, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/Octicons';

import HomeScreen from '../screens/HomeScreen';
import WishlistScreen from '../screens/WishlistScreen';
import MySalesScreen from '../screens/MySalesScreen';
import MessageScreen from '../screens/MessageScreen';
import AccountNavigator from '../screens/AccountScreens';
import {useTheme} from '../context/ThemeContext';
import {useThemeStyles} from '../theme/colors';

const Tab = createBottomTabNavigator();

const BottomTabs = () => {
  const {isDark} = useTheme();
  const {styles} = useThemeStyles(createStyles);
  const {width} = useWindowDimensions();
  const [messageActions, setMessageActions] = useState(null);
  const popupWidth = Math.min(176, width - 24);
  // Messages is the fourth of five equal tabs, so its centre is at 70% of the width.
  const popupLeft = Math.max(12, Math.min(width - popupWidth - 12, width * 0.7 - popupWidth / 2));
  const closeMessageActions = () => setMessageActions(null);
  const chooseMessageAction = action => {closeMessageActions(); action?.();};
  return (
    <>
    <Tab.Navigator
      screenOptions={({route}) => ({

        headerShown: false,

        tabBarActiveTintColor: 'red',
        tabBarInactiveTintColor: isDark ? '#f8fafc' : '#111',

        tabBarStyle: {
          height: 70,
          paddingTop: 8,
          paddingBottom: 8,
          backgroundColor: isDark ? '#1f2937' : '#fff',
          borderTopWidth: 0,
          elevation: 10,
        },

        tabBarLabelStyle: {
          fontSize: 13,
          fontWeight: '500',
          marginBottom: 4,
        },

        tabBarIcon: ({focused, color}) => {

          let iconName;

          if (route.name === 'Home') {
            iconName = 'home';
          }

          else if (route.name === 'Wishlist') {
            iconName = 'heart';
          }

          else if (route.name === 'My Sales') {
            iconName = 'stack';
          }

          else if (route.name === 'Messages') {
            iconName = 'comment-discussion';
          }
          else if (route.name === 'Account') {
            iconName = 'person';
          }

          return (
            <Icon
              name={iconName}
              size={24}
              color={focused ? 'red' : isDark ? '#f8fafc' : '#111'}
            />
          );
        },
      })}>

      <Tab.Screen
        name="Home"
        component={HomeScreen}
      />

      <Tab.Screen
        name="Wishlist"
        component={WishlistScreen}
      />

      <Tab.Screen
        name="My Sales"
        component={MySalesScreen}
      />

      <Tab.Screen
        name="Messages"
        component={MessageScreen}
        listeners={({navigation}) => ({
          tabPress: event => {
            event.preventDefault();
            setMessageActions({
              personal: () => navigation.navigate('Messages'),
              business: () => navigation.getParent()?.navigate('BusinessChats'),
            });
          },
        })}
      />

      <Tab.Screen name="Account" component={AccountNavigator} />
    </Tab.Navigator>
    <Modal transparent animationType="slide" visible={Boolean(messageActions)} onRequestClose={closeMessageActions}>
      <View style={styles.backdrop}>
        <TouchableOpacity activeOpacity={1} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close message options" onPress={closeMessageActions} />
        <View accessibilityViewIsModal style={[styles.popup, {width: popupWidth, left: popupLeft}]}>
          <Text style={styles.popupTitle}>Messages</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="My Messages" hitSlop={4} style={styles.option} onPress={() => chooseMessageAction(messageActions?.personal)}>
            <Icon name="comment-discussion" size={16} color="#ef4444" />
            <Text style={styles.optionText}>My Messages</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Business Chat" hitSlop={4} style={styles.option} onPress={() => chooseMessageAction(messageActions?.business)}>
            <Icon name="briefcase" size={16} color="#ef4444" />
            <Text style={styles.optionText}>Business Chat</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
    </>
  );
};

export default BottomTabs;

const createStyles = colors => StyleSheet.create({
  backdrop: {flex: 1, backgroundColor: '#0005'},
  popup: {position: 'absolute', bottom: 78, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8, borderRadius: 16, backgroundColor: colors.surface},
  popupTitle: {marginBottom: 6, fontSize: 17, fontWeight: '700', color: colors.text},
  option: {minHeight: 38, marginVertical: 4, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, backgroundColor: colors.surfaceMuted},
  optionText: {flexShrink: 1, fontSize: 13, fontWeight: '600', color: colors.text},
});
