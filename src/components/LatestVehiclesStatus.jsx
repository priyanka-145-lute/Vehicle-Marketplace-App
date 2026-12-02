import React from 'react';
import {ActivityIndicator, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useThemeStyles} from '../theme/colors';

export default function LatestVehiclesStatus({latest, empty = false, paginate = false, newVehicles = true}) {
  const {colors, styles} = useThemeStyles(createStyles);
  const label = newVehicles ? 'new vehicles' : 'vehicles';
  if (latest.isLoading) {return <ActivityIndicator accessibilityLabel={`Loading ${label}`} style={styles.status} color={colors.text} />;}
  if (latest.isError) {
    return <View style={styles.status}><Text style={styles.text}>Could not load {label}.</Text><TouchableOpacity accessibilityRole="button" style={styles.button} onPress={latest.retry}><Text style={styles.text}>Try Again</Text></TouchableOpacity></View>;
  }
  if (!empty && (!paginate || !latest.hasMore)) {return null;}
  return <View style={styles.status}>
    {empty && <Text style={styles.text}>{newVehicles ? 'No new vehicles found.' : 'No vehicles found.'}</Text>}
    {paginate && latest.hasMore && <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={latest.loadMore}><Text style={styles.text}>Load more</Text></TouchableOpacity>}
  </View>;
}
const createStyles = colors => StyleSheet.create({
  status: {alignItems: 'center', padding: 8}, text: {color: colors.text, fontSize: 13},
  button: {minHeight: 44, paddingHorizontal: 20, justifyContent: 'center'},
});
