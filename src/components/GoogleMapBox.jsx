import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Alert, Linking, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {WebView} from 'react-native-webview';
import Icon from 'react-native-vector-icons/Ionicons';
import {useThemeStyles} from '../theme/colors';
import {getMapQuery, isGoogleMapLink} from '../data/googleMaps';

const RESOLVE_TIMEOUT_MS = 10000;

// Google only serves its keyless embed inside an iframe.
const mapHtml = query => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;padding:0;border:0;width:100%;height:100%;overflow:hidden}</style></head><body><iframe src="https://maps.google.com/maps?q=${encodeURIComponent(query)}&amp;z=16&amp;output=embed"></iframe></body></html>`;

const GoogleMapBox = ({mapLink, address = ''}) => {
  const {colors, styles} = useThemeStyles(createStyles);
  const link = mapLink.trim();
  const direct = getMapQuery(link);
  const [resolved, setResolved] = useState({link: '', query: ''});

  // Shared links (maps.app.goo.gl) contain no location until redirected.
  useEffect(() => {
    if (direct || !isGoogleMapLink(link)) {return;}
    let active = true;
    const finish = query => {
      if (active) {active = false; setResolved({link, query});}
    };
    const timer = setTimeout(() => finish(''), RESOLVE_TIMEOUT_MS);
    fetch(link).then(response => finish(getMapQuery(response.url)), () => finish('')).finally(() => clearTimeout(timer));
    return () => {active = false; clearTimeout(timer);};
  }, [direct, link]);

  const loading = !direct && isGoogleMapLink(link) && resolved.link !== link;
  const query = direct || (resolved.link === link && resolved.query) || address;
  const openMap = () => Linking.openURL(link).catch(() => Alert.alert('Could not open the map', 'Please try again.'));

  return (
    <View style={styles.container}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open business location in Google Maps" activeOpacity={0.9} onPress={openMap} style={styles.map}>
        {loading ? <ActivityIndicator accessibilityLabel="Loading map" color="#ef4444" /> : query ? (
          <View pointerEvents="none" style={styles.webViewWrap}>
            <WebView source={{html: mapHtml(query), baseUrl: 'https://maps.google.com'}} originWhitelist={['*']} scrollEnabled={false} style={styles.webView} />
          </View>
        ) : <Icon name="map-outline" size={36} color={colors.textMuted} />}
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={openMap} style={styles.directions}>
        <Icon name="navigate" size={16} color="#ef4444" />
        <Text style={styles.directionsText}>Get Directions</Text>
      </TouchableOpacity>
    </View>
  );
};

export default GoogleMapBox;

const createStyles = colors => StyleSheet.create({
  container: {marginTop: 8, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surfaceMuted},
  map: {height: 190, justifyContent: 'center', alignItems: 'center'},
  webViewWrap: {width: '100%', height: '100%'},
  // Slight transparency avoids Android WebView crashes during screen transitions.
  webView: {flex: 1, opacity: 0.99, backgroundColor: 'transparent'},
  directions: {height: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSurface},
  directionsText: {fontSize: 13, fontWeight: '800', color: '#ef4444'},
});
