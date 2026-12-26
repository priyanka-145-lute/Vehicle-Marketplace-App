import React, {useRef, useState} from 'react';
import {ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import NetworkVehicleImage from '../components/NetworkVehicleImage';
import {useGetSelfVehicleListingsInfiniteQuery} from '../redux/api';
import {useThemeStyles} from '../theme/colors';

// Demo data: the backend has no enquiry, wishlist activity or messaging endpoint yet.
const demoListings = [
  {id: 'demo-two-wheeler', title: 'Demo Two Wheeler'},
  {id: 'demo-four-wheeler', title: 'Demo Four Wheeler'},
];
const demoEnquiries = [
  {name: 'Sample Customer A', date: '8 Dec 2026', message: 'Hi, is this vehicle still available?'},
  {name: 'Sample Customer B', date: '7 Dec 2026', message: 'Hello! What is your best price for this vehicle?'},
];
const demoWishlist = [
  {name: 'Sample Customer C', date: '8 Dec 2026'},
  {name: 'Sample Customer D', date: '6 Dec 2026'},
];

const ChatHeader = ({title, navigation}) => {
  const {colors, styles} = useThemeStyles(createStyles);
  return (
    <View style={styles.header}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={styles.back} onPress={() => navigation.goBack()}>
        <Icon name="chevron-back" size={24} color={colors.text} />
      </TouchableOpacity>
      <Text numberOfLines={1} style={styles.heading}>{title}</Text>
    </View>
  );
};

export const BusinessChatsScreen = ({navigation}) => {
  const {colors, styles} = useThemeStyles(createStyles);
  const {currentData, isFetching, isError, isFetchingNextPage, hasNextPage, fetchNextPage, refetch} = useGetSelfVehicleListingsInfiniteQuery();
  const ownListings = [...new Map((currentData?.pages || []).flatMap(page => page.vehicles).map(item => [item.id, item])).values()];
  const listings = ownListings.length || !currentData ? ownListings : demoListings;

  return (
    <SafeAreaView style={styles.container}>
      <ChatHeader title="Business Chat" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        {isFetching && !currentData && <ActivityIndicator accessibilityLabel="Loading listings" color="#ef4444" />}
        {isError && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry listings" style={styles.retry} onPress={() => refetch()}>
            <Text style={styles.text}>Unable to load listings. Tap to retry.</Text>
          </TouchableOpacity>
        )}
        {listings.length > 0 && <Text style={styles.text}>Enquiries and wishlist entries use demo data.</Text>}
        {listings.map(listing => (
          <View key={listing.id} style={[styles.card, styles.row]}>
            {listing.image
              ? <NetworkVehicleImage uri={listing.image} fallbackUri={listing.image} style={styles.image} />
              : <View style={[styles.image, styles.imageFallback]}><Icon name="car-sport-outline" size={30} color={colors.textMuted} /></View>}
            <View style={styles.flex}>
              <Text numberOfLines={2} style={styles.title}>{listing.title}</Text>
              <View style={styles.actions}>
                {['Enquire', 'Wishlist'].map(kind => {
                  const secondary = kind === 'Wishlist';
                  return (
                    <TouchableOpacity
                      key={kind}
                      accessibilityRole="button"
                      accessibilityLabel={`${kind}: ${listing.title}`}
                      hitSlop={{top: 6, bottom: 6, left: 3, right: 3}}
                      style={[styles.button, secondary && styles.secondaryButton]}
                      onPress={() => navigation.navigate('BusinessChatActivity', {name: listing.title, kind})}>
                      <Icon name={secondary ? 'heart-outline' : 'chatbubble-ellipses-outline'} size={16} color={secondary ? colors.text : '#fff'} />
                      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{kind}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        ))}
        {hasNextPage && ownListings.length > 0 && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Load more listings" disabled={isFetchingNextPage} style={styles.retry} onPress={() => fetchNextPage()}>
            <Text style={styles.link}>{isFetchingNextPage ? 'Loading…' : 'Load more'}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export const BusinessChatActivityScreen = ({navigation, route}) => {
  const {styles} = useThemeStyles(createStyles);
  const {name: listingName, kind} = route.params;
  const enquiries = kind === 'Enquire';
  return (
    <SafeAreaView style={styles.container}>
      <ChatHeader title="Business Activity" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{listingName}</Text>
        <Text style={styles.text}>{enquiries ? 'Demo enquiries' : 'Demo wishlist activity'}</Text>
        {(enquiries ? demoEnquiries : demoWishlist).map(({name, date, message}) => (
          <View key={name} style={[styles.card, styles.row]}>
            <View style={styles.flex}>
              <Text style={styles.title}>{name}</Text>
              <Text style={styles.text}>{date}</Text>
            </View>
            {message !== undefined && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Chat with ${name}`}
                hitSlop={{top: 6, bottom: 6, left: 3, right: 3}}
                style={[styles.button, styles.chatButton]}
                onPress={() => navigation.navigate('BusinessConversation', {name, message})}>
                <Icon name="chatbubble-ellipses-outline" size={16} color="#fff" />
                <Text style={styles.buttonText}>Chat</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

export const BusinessConversationScreen = ({navigation, route}) => {
  const {colors, styles} = useThemeStyles(createStyles);
  const {name, message: firstMessage} = route.params;
  const thread = useRef(null);
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState([]);
  const send = () => {
    const text = draft.trim();
    if (!text) {return;}
    setSent(current => [...current, text]);
    setDraft('');
  };
  return (
    <SafeAreaView style={styles.container}>
      <ChatHeader title="Chat" navigation={navigation} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <View style={styles.contact}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{name.charAt(0)}</Text></View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.contactName}>{name}</Text>
            <Text style={styles.status}>Demo chat</Text>
          </View>
        </View>
        <ScrollView ref={thread} style={styles.flex} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled" onContentSizeChange={() => thread.current?.scrollToEnd?.({animated: true})}>
          <View style={[styles.bubble, styles.received]}><Text style={[styles.message, styles.receivedText]}>{firstMessage}</Text></View>
          {sent.map((text, index) => (
            <View key={`${index}-${text}`} style={[styles.bubble, styles.sent]}><Text style={[styles.message, styles.sentText]}>{text}</Text></View>
          ))}
        </ScrollView>
        <View style={styles.composer}>
          <TextInput accessibilityLabel="Message" multiline maxLength={2000} value={draft} onChangeText={setDraft} placeholder="Write a message..." placeholderTextColor={colors.textMuted} style={styles.input} />
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Send message" onPress={send} style={styles.send}>
            <Icon name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = colors => StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1, backgroundColor: colors.background},
  header: {height: 60, paddingHorizontal: 12, gap: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface},
  back: {width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted},
  heading: {flex: 1, fontSize: 20, fontWeight: '800', color: colors.text},
  content: {padding: 12, gap: 8},
  card: {padding: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface},
  row: {flexDirection: 'row', alignItems: 'center', gap: 10},
  image: {width: 64, height: 58, borderRadius: 6, overflow: 'hidden'},
  imageFallback: {alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted},
  title: {fontSize: 15, fontWeight: '700', color: colors.text},
  text: {color: colors.textMuted},
  retry: {minHeight: 44, justifyContent: 'center', alignItems: 'center'},
  link: {fontSize: 14, fontWeight: '600', color: '#ef4444'},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 5},
  button: {minHeight: 32, paddingHorizontal: 10, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#ef4444'},
  chatButton: {paddingHorizontal: 16},
  secondaryButton: {backgroundColor: colors.surfaceMuted},
  buttonText: {fontSize: 12, fontWeight: '700', color: '#fff'},
  secondaryButtonText: {color: colors.text},
  contact: {flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.border},
  avatar: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ef4444'},
  avatarText: {fontSize: 19, fontWeight: '800', color: '#fff'},
  contactName: {fontSize: 17, fontWeight: '800', color: colors.text},
  status: {fontSize: 12, marginTop: 2, color: colors.textMuted},
  thread: {padding: 14},
  bubble: {maxWidth: '80%', marginBottom: 10, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16},
  received: {alignSelf: 'flex-start', backgroundColor: colors.surfaceMuted},
  sent: {alignSelf: 'flex-end', backgroundColor: '#ef4444'},
  message: {fontSize: 15, lineHeight: 21},
  receivedText: {color: colors.text},
  sentText: {color: '#fff'},
  composer: {flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.border},
  input: {flex: 1, maxHeight: 92, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 20, color: colors.text, backgroundColor: colors.surfaceMuted},
  send: {width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ef4444'},
});
