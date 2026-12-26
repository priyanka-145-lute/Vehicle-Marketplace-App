import {useThemeStyles} from '../theme/colors';
import React, {useState} from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import SearchBar from '../components/SearchBar';

// No parts API yet, so there are no listings to show.
const PARTS = {
  '2wheeler-parts': {
    title: 'Two Wheeler Old Parts',
    subtitle: 'Parts on sale for your bike & scooter',
    categoryLabel: 'Motorcycle & scooter parts only',
    items: [],
  },
  '4wheeler-parts': {
    title: 'Four Wheeler Old Parts',
    subtitle: 'Quality car parts at sale prices',
    categoryLabel: 'Car parts only',
    items: [],
  },
};

const PartsScreen = ({navigation, route}) => {
  const {colors, styles} = useThemeStyles(createStyles);

  const catalog = PARTS[route.params?.partType] || PARTS['2wheeler-parts'];
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const items = catalog.items.filter(item => `${item.name} ${item.brand}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <View style={styles.container}>
      <View style={[styles.header, {paddingTop: insets.top + 10}]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}><Text style={styles.title}>{catalog.title}</Text><Text style={styles.subtitle}>{catalog.subtitle}</Text></View>
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search old parts..." />

      <FlatList
        ListHeaderComponent={(
          <>
            <View style={styles.saleHeading}>
              <Text style={styles.saleTitle}>All Parts</Text>
              <View style={styles.categoryChip}><Text style={styles.categoryChipText}>{catalog.categoryLabel}</Text></View>
            </View>
          </>
        )}
        data={items}
        ListEmptyComponent={<Text style={styles.emptyText}>No parts found</Text>}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, {paddingBottom: insets.bottom + 20}]}
        renderItem={({item}) => <TouchableOpacity activeOpacity={0.85} style={styles.card}><View style={styles.badge}><Text style={styles.badgeText}>SALE</Text></View><Image source={item.image} style={styles.partImage} /><Text style={styles.partName} numberOfLines={2}>{item.name}</Text><Text style={styles.brand} numberOfLines={1}>{item.brand}</Text><View style={styles.priceRow}><Text style={styles.price}>{item.price}</Text><Text style={styles.oldPrice}>{item.oldPrice}</Text></View></TouchableOpacity>}
      />
    </View>
  );
};

export default PartsScreen;

const createStyles = colors => StyleSheet.create({  emptyText: {padding: 24, textAlign: 'center', color: colors.textMuted},
  headerContent: {flex: 1},
  container: {flex: 1, backgroundColor: colors.background}, header: {paddingHorizontal: 15, paddingTop: 10, paddingBottom: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 12}, backButton: {width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center'}, title: {fontSize: 19, fontWeight: '800', color: colors.text}, subtitle: {fontSize: 12, color: colors.textMuted, marginTop: 3}, saleHeading: {marginHorizontal: 14, marginVertical: 8}, saleTitle: {fontSize: 17, fontWeight: '800', color: colors.text}, categoryChip: {alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, backgroundColor: colors.accentSurface}, categoryChipText: {fontSize: 11, fontWeight: '700', color: '#ef4444'}, list: {paddingBottom: 30}, row: {justifyContent: 'space-between', paddingHorizontal: 10}, card: {width: '48%', marginBottom: 14, padding: 10, borderRadius: 16, backgroundColor: colors.surface, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3}, badge: {position: 'absolute', top: 10, left: 10, zIndex: 1, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, backgroundColor: '#ef4444'}, badgeText: {fontSize: 9, fontWeight: '800', color: '#fff'}, partImage: {width: '100%', height: 115, resizeMode: 'contain', borderRadius: 12, backgroundColor: colors.surfaceMuted}, partName: {fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 10, minHeight: 38}, brand: {fontSize: 12, color: colors.textMuted, marginTop: 5}, priceRow: {flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6}, price: {fontSize: 15, fontWeight: '700', color: 'red'}, oldPrice: {fontSize: 11, color: colors.textMuted, textDecorationLine: 'line-through'},
});
