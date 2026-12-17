import React from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import useBrandModels from '../hooks/useBrandModels';
import {useThemeStyles} from '../theme/colors';

const ModelDropdown = ({brandId, value, modelId, onChange, open, onOpenChange, enabled = true}) => {
  const {colors, styles} = useThemeStyles(createStyles);
  const {ready, models, isFetching, failed, refetch} = useBrandModels(brandId, enabled);
  const select = model => {onChange(model); onOpenChange(false);};

  return <View>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Select Model" accessibilityState={{expanded: Boolean(open), disabled: !ready}} disabled={!ready} style={[styles.dropdown, open && styles.dropdownOpen, !ready && styles.disabled]} onPress={() => onOpenChange(!open)}>
      <Text style={styles.text}>{value || 'All Models'}</Text><Icon name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.textMuted} />
    </TouchableOpacity>
    {ready && isFetching ? <ActivityIndicator accessibilityLabel="Loading models" color="#ef4444" /> : null}
    {ready && failed && !isFetching ? <View><Text accessibilityRole="alert" style={styles.error}>Could not load models.</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry models" onPress={refetch} style={styles.option}><Text style={styles.retry}>Try Again</Text></TouchableOpacity></View> : null}
    {open && ready && !isFetching && !failed ? <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.options}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Model: All Models" accessibilityState={{selected: !modelId && (!value || value === 'All Models')}} style={styles.option} onPress={() => select(null)}><Text style={styles.text}>All Models</Text></TouchableOpacity>
      {models.map(model => {
        const selected = modelId != null && String(modelId) === String(model.VEHICLEMODELID);
        return <TouchableOpacity key={model.VEHICLEMODELID} accessibilityRole="button" accessibilityLabel={`Model: ${model.MODELNAME}`} accessibilityState={{selected}} style={styles.option} onPress={() => select(model)}><Text style={[styles.text, selected && styles.selected]}>{model.MODELNAME}</Text>{selected && <Icon name="checkmark" size={15} color="#ff1838" />}</TouchableOpacity>;
      })}
      {!models.length && <Text style={styles.empty}>No models available.</Text>}
    </ScrollView> : null}
  </View>;
};

export default ModelDropdown;

const createStyles = colors => StyleSheet.create({
  dropdown: {height: 39, paddingHorizontal: 9, borderWidth: 1, borderColor: colors.border, borderRadius: 5, backgroundColor: colors.surfaceMuted, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  dropdownOpen: {borderColor: '#ff1838'}, disabled: {opacity: 0.5}, text: {flex: 1, fontSize: 10, color: colors.text}, selected: {color: '#ff1838', fontWeight: '700'},
  options: {maxHeight: 220, borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, backgroundColor: colors.surface},
  option: {minHeight: 34, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border},
  empty: {padding: 12, color: colors.textMuted, fontSize: 12}, error: {color: '#dc2626', fontSize: 12, marginTop: 6}, retry: {color: '#ef4444', fontSize: 12, fontWeight: '600'},
});
