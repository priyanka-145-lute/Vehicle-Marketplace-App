import {useThemeStyles} from '../theme/colors';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Dimensions, FlatList, Image, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import SearchBar from '../components/SearchBar';
import {getVehicleType, VEHICLE_TYPE_IDS, vehicleImageUrl} from '../data/latestVehicles';
import {useGetBusinessServicesByTypeInfiniteQuery} from '../redux/api';
import {isBusinessApproved} from '../redux/businessProfileResult';

const {width} = Dimensions.get('window');

const textValue = value => typeof value === 'string' ? value.trim() : '';
const mapBusiness = item => ({
  id: String(item.BusinessProfileID),
  businessProfileId: item.BusinessProfileID,
  name: textValue(item.BusinessName),
  ownerName: textValue(item.OwnerName),
  phone: textValue(item.Mobile),
  email: textValue(item.Email),
  address: [...new Set([item.BusinessAddress, item.City, item.District, item.State, item.Pincode].map(textValue).filter(Boolean))].join(', '),
  services: [textValue(item.ServicesNAME)].filter(Boolean),
  description: textValue(item.LongDescription) || textValue(item.ShortDescription),
  mapLink: textValue(item.MapLink),
  image: vehicleImageUrl(item.BannerImage),
});

const ServicesScreen = ({navigation, route}) => {
  const {colors, styles} = useThemeStyles(createStyles);

  const insets = useSafeAreaInsets();
  const sliderRef = useRef(null);
  const [activeBanner, setActiveBanner] = useState(0);
  const [search, setSearch] = useState('');
  const type = getVehicleType(route?.params?.serviceTitle?.replace(/\s+Services$/i, ''));
  const typeId = route?.params?.VEHICLETYPEID ?? VEHICLE_TYPE_IDS[type];
  const validType = Number.isSafeInteger(Number(typeId)) && Number(typeId) > 0;
  const {currentData, isFetching, isError, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch} = useGetBusinessServicesByTypeInfiniteQuery(typeId, {skip: !validType});
  const businesses = useMemo(() => {
    const rows = currentData?.pages?.flatMap(page => page.data) || [];
    const unique = new Map();
    rows.forEach(item => {
      if (item?.BusinessProfileID != null && textValue(item.BusinessName) && item.IsActive === true && isBusinessApproved(item.ApprovalStatus)) {
        unique.set(String(item.BusinessProfileID), mapBusiness(item));
      }
    });
    return [...unique.values()];
  }, [currentData]);
  const shops = businesses.filter(item => `${item.name} ${item.address} ${item.services.join(' ')} ${item.ownerName}`.toLowerCase().includes(search.trim().toLowerCase()));
  const banners = businesses.slice(0, 3);

  useEffect(() => {setActiveBanner(0);}, [typeId, banners.length]);

  useEffect(() => {
    if (banners.length < 2) {return undefined;}
    const timer = setInterval(() => {
      const nextIndex = (activeBanner + 1) % banners.length;
      sliderRef.current?.scrollToIndex({index: nextIndex, animated: true});
    }, 3500);
    return () => clearInterval(timer);
  }, [activeBanner, banners.length]);

  return (
    <View style={styles.container}>
      <View style={[styles.header, {paddingTop: insets.top + 10}]}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Icon name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}><Text style={styles.heading}>{route?.params?.serviceTitle || 'Vehicle Services'}</Text><Text style={styles.headerSubtitle}>Browse vehicle service businesses</Text></View>
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search vehicle services..." />

      <FlatList
        data={shops}
        ListEmptyComponent={!validType ? <Text style={styles.emptyText}>Select a vehicle service category.</Text> : isFetching && !currentData ? <ActivityIndicator accessibilityLabel="Loading businesses" color="#ef4444" style={styles.status} /> : isError && !currentData ? <View style={styles.status}><Text style={styles.statusText}>Could not load businesses.</Text><TouchableOpacity accessibilityLabel="Retry businesses" accessibilityRole="button" style={styles.detailsButton} onPress={refetch}><Text style={styles.detailsText}>Try Again</Text></TouchableOpacity></View> : <Text style={styles.emptyText}>No services found</Text>}
        ListFooterComponent={isFetchingNextPage ? <ActivityIndicator accessibilityLabel="Loading more businesses" color="#ef4444" style={styles.status} /> : currentData && isFetchNextPageError ? <View style={styles.status}><Text style={styles.statusText}>Could not load more businesses.</Text><TouchableOpacity accessibilityRole="button" style={styles.detailsButton} onPress={fetchNextPage}><Text style={styles.detailsText}>Try Again</Text></TouchableOpacity></View> : hasNextPage && !isFetching ? <View style={styles.status}><TouchableOpacity accessibilityRole="button" style={styles.detailsButton} onPress={fetchNextPage}><Text style={styles.detailsText}>Load more</Text></TouchableOpacity></View> : null}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, {paddingBottom: insets.bottom + 20}]}
        ListHeaderComponent={(
          <>
            {banners.length > 0 && <>
            <Text style={styles.sectionHeading}>Featured Services</Text>
            <FlatList
              ref={sliderRef}
              data={banners}
              horizontal
              getItemLayout={(_, index) => ({length: width, offset: width * index, index})}
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={item => item.id}
              onMomentumScrollEnd={event => setActiveBanner(Math.round(event.nativeEvent.contentOffset.x / width))}
              renderItem={({item}) => <View style={styles.banner}>{item.image ? <Image source={{uri: item.image}} style={styles.bannerImage} /> : <View style={[styles.bannerImage, styles.bannerPlaceholder]} />}<View style={styles.overlay} /><View style={styles.bannerText}><Text numberOfLines={2} style={styles.bannerTitle}>{item.name}</Text><Text numberOfLines={2} style={styles.bannerSubtitle}>{item.services.join(', ') || item.address}</Text></View></View>}
            />
            <View style={styles.dots}>{banners.map((item, index) => <View key={item.id} style={[styles.dot, activeBanner === index && styles.activeDot]} />)}</View>
            </>}
            <Text style={styles.sectionTitle}>All Services</Text>
          </>
        )}
        renderItem={({item}) => (
          <View style={styles.card}>
            {item.image ? <Image source={{uri: item.image}} style={styles.shopImage} /> : <View style={[styles.shopImage, styles.imagePlaceholder]} accessibilityLabel="No business image available"><Icon name="construct-outline" size={28} color={colors.textMuted} /></View>}
            <View style={styles.cardContent}>
              <Text numberOfLines={2} style={styles.shopName}>{item.name}</Text>
              <View style={styles.addressRow}><Icon name="location-outline" size={14} color={colors.textMuted} /><Text numberOfLines={2} style={styles.address}>{item.address}</Text></View>
              {!!item.ownerName && <Text numberOfLines={1} style={styles.businessInfo}>{item.ownerName}</Text>}
              {!!item.phone && <Text numberOfLines={1} style={styles.businessInfo}>{item.phone}</Text>}
              <View style={styles.chips}>{item.services.map(service => <View key={service} style={styles.chip}><Text style={styles.chipText}>{service}</Text></View>)}</View>
              <TouchableOpacity accessibilityRole="button" style={styles.detailsButton} onPress={() => navigation.navigate('ServiceDetails', {item})}>
                <Text style={styles.detailsText}>View Details</Text><Icon name="chevron-forward" size={15} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
};

export default ServicesScreen;

const createStyles = colors => StyleSheet.create({
  sectionHeading: {fontSize: 17, fontWeight: '700', color: colors.text, marginHorizontal: 16, marginTop: 12}, emptyText: {padding: 24, textAlign: 'center', color: colors.textMuted},
  status: {padding: 16}, statusText: {textAlign: 'center', color: colors.textMuted},
  headerContent: {flex: 1},
  container: {flex: 1, backgroundColor: colors.background},
  header: {paddingHorizontal: 15, paddingBottom: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 12},
  backButton: {width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center'},
  heading: {fontSize: 19, fontWeight: '800', color: colors.text},
  headerSubtitle: {fontSize: 12, color: colors.textMuted, marginTop: 3},
  list: {paddingBottom: 30},
  banner: {width, height: 160, paddingHorizontal: 14, paddingTop: 14},
  bannerImage: {width: width - 28, height: 146, borderRadius: 18, resizeMode: 'cover'},
  bannerPlaceholder: {backgroundColor: colors.textMuted},
  overlay: {position: 'absolute', left: 14, right: 14, top: 14, height: 146, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.45)'},
  bannerText: {position: 'absolute', left: 34, right: 30, top: 35},
  bannerTitle: {fontSize: 24, fontWeight: '900', color: '#fff'},
  bannerSubtitle: {fontSize: 13, lineHeight: 20, color: '#fff', marginTop: 7},
  dots: {flexDirection: 'row', justifyContent: 'center', marginTop: 4, marginBottom: 8},
  dot: {width: 7, height: 7, marginHorizontal: 4, borderRadius: 4, backgroundColor: colors.textMuted},
  activeDot: {width: 18, backgroundColor: '#ef4444'},
  sectionTitle: {fontSize: 17, fontWeight: '800', color: colors.text, marginHorizontal: 14, marginTop: 8, marginBottom: 12},
  row: {justifyContent: 'space-between', paddingHorizontal: 10},
  card: {width: '48%', marginBottom: 14, padding: 10, borderRadius: 16, backgroundColor: colors.surface, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3},
  shopImage: {resizeMode: 'cover', width: '100%', height: 90, borderRadius: 12, backgroundColor: colors.surfaceMuted},
  imagePlaceholder: {alignItems: 'center', justifyContent: 'center'},
  businessInfo: {fontSize: 12, color: colors.textMuted, marginTop: 4},
  cardContent: {marginTop: 8, flex: 1},
  shopName: {minHeight: 38, lineHeight: 19, fontSize: 15, fontWeight: '700', color: colors.text},
  addressRow: {flexDirection: 'row', alignItems: 'center', marginTop: 5},
  address: {flex: 1, minHeight: 28, lineHeight: 16, marginLeft: 4, fontSize: 12, color: colors.textMuted},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6},
  chip: {paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, backgroundColor: colors.accentSurface},
  chipText: {fontSize: 10, fontWeight: '700', color: '#ef4444'},
  detailsButton: {height: 36, marginTop: 6, borderRadius: 12, backgroundColor: '#ef4444', flexDirection: 'row', alignItems: 'center', justifyContent: 'center'},
  detailsText: {fontSize: 11, fontWeight: '800', color: '#fff', marginRight: 4},
});
