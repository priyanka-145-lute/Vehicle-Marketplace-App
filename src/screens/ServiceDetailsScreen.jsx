import {useThemeStyles} from '../theme/colors';
import React, {useState} from 'react';
import {ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import {useGetMyGalleryQuery, useGetSubBusinessServicesQuery} from '../redux/api';
import {isBusinessProfileId, mapBusinessGallery, mapSubBusinessServices} from '../data/businessServices';

const ServiceDetailsScreen = ({navigation, route}) => {
  const {colors, styles} = useThemeStyles(createStyles);

  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('Overview');
  const item = route?.params?.item || {};
  const services = item.services || [];
  const phone = item.phone || '';
  const directionsUrl = /^https?:\/\//i.test(item.mapLink || '') ? item.mapLink : item.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.address)}` : '';
  const businessProfileId = isBusinessProfileId(item.businessProfileId) ? String(item.businessProfileId) : undefined;
  const subServices = useGetSubBusinessServicesQuery(businessProfileId, {skip: !businessProfileId, refetchOnMountOrArgChange: true});
  const availableServices = mapSubBusinessServices(subServices.currentData, businessProfileId);
  const servicesLoading = Boolean(businessProfileId) && (subServices.isFetching || (!subServices.currentData && !subServices.isError));
  const gallery = useGetMyGalleryQuery(businessProfileId, {skip: !businessProfileId, refetchOnMountOrArgChange: true});
  const galleryLoading = Boolean(businessProfileId) && (gallery.isFetching || (!gallery.currentData && !gallery.isError));
  const galleryImages = [...new Set(mapBusinessGallery(gallery.currentData, businessProfileId))];
  const noImages = !galleryImages.length && !galleryLoading && !gallery.isError;
  const galleryStatus = galleryLoading ? <ActivityIndicator accessibilityLabel="Loading gallery images" color="#ef4444" /> : gallery.isError ? <View>
    <Text accessibilityRole="alert" style={styles.body}>Could not load gallery images.</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry gallery images" onPress={gallery.refetch} style={styles.directionsButton}><Text style={styles.directionsText}>Try Again</Text></TouchableOpacity>
  </View> : null;
  const serviceStatus = servicesLoading ? <ActivityIndicator accessibilityLabel="Loading available services" color="#ef4444" /> : subServices.isError ? <View>
    <Text accessibilityRole="alert" style={styles.body}>Could not load services.</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry available services" onPress={subServices.refetch} style={styles.directionsButton}><Text style={styles.directionsText}>Try Again</Text></TouchableOpacity>
  </View> : null;

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.imageWrap}>
          {item.image ? <Image source={typeof item.image === 'string' ? {uri: item.image} : item.image} style={styles.heroImage} /> : <View style={[styles.heroImage, styles.imagePlaceholder]} accessibilityLabel="No business image available"><Icon name="construct-outline" size={42} color={colors.textMuted} /></View>}
          <TouchableOpacity style={[styles.backButton, {top: insets.top + 10}]} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
            <Icon name="chevron-back" size={24} color="#111827" />
          </TouchableOpacity>
        </View>

        <View style={styles.sheet}>
          <View style={styles.summary}>
            <Text style={styles.name}>{item.name}</Text>
            {!!item.address && <View style={styles.metaRow}><Icon name="location-outline" size={15} color={colors.textMuted} /><Text style={styles.meta}>{item.address}</Text></View>}
            {!!item.ownerName && <Text style={[styles.meta, styles.ownerName]}>Owner: {item.ownerName}</Text>}
            <View style={styles.chips}>{services.map(service => <View key={service} style={styles.chip}><Text style={styles.chipText}>{service}</Text></View>)}</View>
          </View>

          <View style={styles.tabs}>
            {['Overview', 'Contact', 'Images'].map(tab => (
              <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && styles.activeTab]} onPress={() => setActiveTab(tab)}>
                <Icon name={tab === 'Overview' ? 'information-circle-outline' : tab === 'Contact' ? 'call-outline' : 'images-outline'} size={18} color={activeTab === tab ? '#ef4444' : colors.textMuted} />
                <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {activeTab === 'Overview' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About {item.name}</Text>
              <Text style={styles.body}>{item.description || 'No description available.'}</Text>

              <Text style={styles.sectionTitle}>Available Services</Text>
              {serviceStatus}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
                {availableServices.map((service, index) => (
                  <View key={index} style={styles.serviceCard}>
                    {service.image ? <Image source={{uri: service.image}} style={styles.servicePhoto} /> : <View style={styles.serviceIcon}><Icon name="construct-outline" size={23} color="#ef4444" /></View>}
                    <Text style={styles.serviceName}>{service.name}</Text>
                    {!!service.description && <Text style={styles.serviceDescription}>{service.description}</Text>}
                  </View>
                ))}
              </ScrollView>
              {!servicesLoading && !subServices.isError && !availableServices.length && <Text style={styles.body}>No services available</Text>}

              <Text style={styles.galleryTitle}>Our Work</Text>
              {galleryStatus}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalList}>
                {galleryImages.map((image, index) => <Image key={index} source={typeof image === 'string' ? {uri: image} : image} style={styles.galleryImage} />)}
              </ScrollView>
              {noImages && <Text style={styles.body}>No images available</Text>}
            </View>
          ) : activeTab === 'Contact' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Contact Information</Text>
              {!!item.address && <ContactRow icon="location-outline" label="Address" value={item.address} onPress={() => Linking.openURL(directionsUrl)} />}
              {!!phone && <ContactRow icon="call-outline" label="Call Us" value={phone} onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)} />}
              {!!phone && <ContactRow icon="logo-whatsapp" label="WhatsApp" value={phone} onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}`)} />}
              {!!item.email && <ContactRow icon="mail-outline" label="Email" value={item.email} onPress={() => Linking.openURL(`mailto:${item.email}`)} />}
              {!!item.website && <ContactRow icon="globe-outline" label="Website" value={item.website} onPress={() => Linking.openURL(`https://${item.website}`)} />}
              {!!directionsUrl && <><TouchableOpacity style={styles.locationCard} onPress={() => Linking.openURL(directionsUrl)} accessibilityRole="button">
                <Text style={styles.locationText}>{item.address}</Text>
                <Icon name="location" size={24} color="#ef4444" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.directionsButton} onPress={() => Linking.openURL(directionsUrl)} accessibilityRole="button">
                <Icon name="navigate" size={15} color="#ef4444" />
                <Text style={styles.directionsText}>Get Directions</Text>
              </TouchableOpacity></>}
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Images</Text>
              {galleryStatus}
              <View style={styles.sectionImagesGrid}>
                {galleryImages.map((image, index) => (
                  <Image key={index} accessibilityLabel={`${item.name || 'Workshop'} photo ${index + 1}`} source={typeof image === 'string' ? {uri: image} : image} style={styles.sectionImage} />
                ))}
              </View>
              {noImages && <Text style={styles.body}>No images available</Text>}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const ContactRow = ({icon, label, value, onPress}) => {
  const {styles} = useThemeStyles(createStyles);
  return (<TouchableOpacity style={styles.contactRow} onPress={onPress} accessibilityRole="button">
    <View style={styles.contactIcon}><Icon name={icon} size={20} color="#ef4444" /></View>
    <View style={styles.contactCopy}><Text style={styles.contactLabel}>{label}</Text><Text style={styles.contactValue}>{value}</Text></View>
    <Icon name="chevron-forward" size={18} color="#ef4444" />
  </TouchableOpacity>);
};

export default ServiceDetailsScreen;

const createStyles = colors => StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  imageWrap: {height: 260, backgroundColor: colors.surfaceMuted},
  heroImage: {width: '100%', height: '100%', resizeMode: 'cover'},
  imagePlaceholder: {alignItems: 'center', justifyContent: 'center'},
  backButton: {position: 'absolute', left: 16, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center'},
  sheet: {marginTop: -24, paddingBottom: 30, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.surface, overflow: 'hidden'},
  summary: {paddingHorizontal: 18, paddingTop: 24, paddingBottom: 16},
  name: {fontSize: 23, fontWeight: '900', color: colors.text},
  metaRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 9},
  meta: {fontSize: 12, color: colors.textMuted, marginLeft: 4},
  ownerName: {marginTop: 9},
  chips: {flexDirection: 'row', gap: 7, marginTop: 12},
  chip: {paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6, backgroundColor: colors.accentSurface},
  chipText: {fontSize: 10, fontWeight: '700', color: '#ef4444'},
  tabs: {height: 52, padding: 4, marginHorizontal: 18, borderRadius: 14, backgroundColor: colors.surfaceMuted, flexDirection: 'row'},
  tab: {flex: 1, borderRadius: 11, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center'},
  activeTab: {backgroundColor: colors.accentSurface},
  tabText: {fontSize: 13, fontWeight: '600', color: colors.textMuted},
  activeTabText: {color: '#ef4444'},
  section: {paddingHorizontal: 18, paddingTop: 20},
  sectionImagesGrid: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  sectionImage: {width: '48%', height: 140, borderRadius: 14, resizeMode: 'cover', backgroundColor: colors.surfaceMuted, marginBottom: 16},
  sectionTitle: {fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 12, marginTop: 5},
  body: {fontSize: 13, lineHeight: 21, color: colors.textMuted, marginBottom: 18},
  horizontalList: {gap: 10, paddingRight: 18, paddingBottom: 4},
  serviceCard: {width: 112, minHeight: 112, padding: 12, borderRadius: 16, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center'},
  serviceIcon: {width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSurface, alignItems: 'center', justifyContent: 'center'},
  serviceName: {fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.text, textAlign: 'center', marginTop: 9},
  servicePhoto: {width: '100%', height: 64, borderRadius: 10, resizeMode: 'cover'},
  serviceDescription: {fontSize: 11, lineHeight: 16, color: colors.textMuted, textAlign: 'center', marginTop: 5},
  galleryTitle: {fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 12, marginTop: 22},
  galleryImage: {width: 170, height: 110, borderRadius: 14, backgroundColor: colors.surfaceMuted},
  contactRow: {minHeight: 76, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center'},
  contactIcon: {width: 42, height: 42, borderRadius: 12, backgroundColor: colors.accentSurface, alignItems: 'center', justifyContent: 'center'},
  contactCopy: {flex: 1, marginHorizontal: 12},
  contactLabel: {fontSize: 12, fontWeight: '800', color: colors.text},
  contactValue: {fontSize: 12, lineHeight: 18, color: colors.textMuted, marginTop: 4},
  locationCard: {height: 112, marginTop: 18, borderRadius: 14, backgroundColor: '#edf7f1', alignItems: 'center', justifyContent: 'center', gap: 12},
  locationText: {fontSize: 13, fontWeight: '700', color: '#4b715b'},
  directionsButton: {height: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center'},
  directionsText: {fontSize: 12, fontWeight: '800', color: '#ef4444'},
});
